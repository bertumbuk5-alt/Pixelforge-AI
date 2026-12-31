import type {
  ActualExecutionProvider,
  AppError,
  AppSettings,
  EnhancedResult,
  ExecutionMode,
  HardwareInfo,
  ProcessingProgress,
  UpscaleTarget,
} from '../types/app';
import type { StoredModelRecord } from '../models/modelTypes';
import type { WorkerRequest, WorkerResponse } from '../workers/inference.worker';
import { hardwareDetector } from './HardwareDetector';
import {
  applyPreservedAlpha,
  decodeImageFileToImageData,
  imageDataToBlob,
  imageDataToNCHWFloat32,
  resizeImageDataHighQuality,
} from './ImageProcessor';
import { extractTileImageData, TileAccumulator } from './TileProcessor';
import {
  assessMemorySafety,
  buildTilePlan,
  clampTileSize,
  getRecommendedTileSize,
  planUpscalePipeline,
  type TileRect,
} from '../utils/tileMath';
import { dbStorage } from '../storage/IndexedDBStorage';

export interface LoadedModelInfo {
  modelId: string;
  displayName: string;
  nativeUpscaleFactor: 2 | 4;
  supportsTwoStage8x: boolean;
  actualProvider: ActualExecutionProvider;
  fellBackToWasm: boolean;
  fallbackReason: string | null;
  inputName: string;
  outputName: string;
  loadDurationMs: number;
}

export class AIEngine {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<
    number,
    {
      resolve: (value: WorkerResponse) => void;
      reject: (reason: unknown) => void;
    }
  >();
  private hardware: HardwareInfo | null = null;
  private loadedModel: LoadedModelInfo | null = null;
  private actualProvider: ActualExecutionProvider = 'uninitialized';
  private cancelled = false;
  private processing = false;

  async initialize(): Promise<HardwareInfo> {
    if (!this.hardware) {
      this.hardware = await this.detectHardware();
    }
    this.ensureWorker();
    const safeThreads = this.hardware.wasmThreadsSupported && this.hardware.hardwareConcurrency
      ? Math.min(4, Math.max(1, this.hardware.hardwareConcurrency - 1))
      : 1;
    await this.sendToWorker({
      type: 'configure',
      wasmPaths: '/ort/',
      numThreads: safeThreads,
    });
    return this.hardware;
  }

  async detectHardware(): Promise<HardwareInfo> {
    this.hardware = await hardwareDetector.detect();
    return this.hardware;
  }

  getHardwareInfo(): HardwareInfo | null {
    return this.hardware;
  }

  getLoadedModel(): LoadedModelInfo | null {
    return this.loadedModel;
  }

  getActualProvider(): ActualExecutionProvider {
    return this.actualProvider;
  }

  isProcessing(): boolean {
    return this.processing;
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(
      new URL('../workers/inference.worker.ts', import.meta.url),
      { type: 'module' }
    );
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const res = event.data;
      const entry = this.pending.get(res.id);
      if (!entry) return;
      this.pending.delete(res.id);
      if (res.ok) {
        entry.resolve(res);
      } else {
        entry.reject(Object.assign(new Error(res.error), { code: res.code }));
      }
    };
    worker.onerror = (err) => {
      for (const [, entry] of this.pending) {
        entry.reject(new Error(err.message || 'Inference worker crashed unexpectedly.'));
      }
      this.pending.clear();
      this.worker = null;
      this.loadedModel = null;
      this.actualProvider = 'uninitialized';
    };
    this.worker = worker;
    return worker;
  }

  private sendToWorker(
    payload: Omit<WorkerRequest, 'id'> | Record<string, unknown>,
    transfer?: Transferable[]
  ): Promise<WorkerResponse> {
    const worker = this.ensureWorker();
    const id = this.nextRequestId++;
    return new Promise<WorkerResponse>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ ...payload, id }, transfer ?? []);
    });
  }

  async loadModel(
    record: StoredModelRecord,
    executionMode: ExecutionMode
  ): Promise<LoadedModelInfo> {
    if (record.sha256Expected && !record.checksumVerified) {
      throw this.createAppError(
        'SHA256_MISMATCH',
        'Model integrity check failed',
        'This stored model failed its SHA-256 verification check and cannot be executed. Reinstall it from Model Marketplace.'
      );
    }

    const hw = await this.initialize();
    const loadStart = performance.now();
    const buffer = await record.blob.arrayBuffer();

    const res = await this.sendToWorker(
      {
        type: 'load-model',
        modelBuffer: buffer,
        requestedMode: executionMode,
        webGpuAvailable: hw.webGpuAvailable,
      },
      [buffer]
    );

    if (!res.ok || res.type !== 'model-loaded') {
      throw new Error('Unexpected response while loading ONNX model.');
    }

    const loadDurationMs = performance.now() - loadStart;
    this.actualProvider = res.actualProvider;
    this.loadedModel = {
      modelId: record.modelId,
      displayName: record.displayName,
      nativeUpscaleFactor: record.nativeUpscaleFactor,
      supportsTwoStage8x: record.supportsTwoStage8x,
      actualProvider: res.actualProvider,
      fellBackToWasm: res.fellBackToWasm,
      fallbackReason: res.fallbackReason,
      inputName: res.inputName,
      outputName: res.outputName,
      loadDurationMs,
    };

    await dbStorage.updateModelLastLoaded(record.modelId, Date.now());
    return this.loadedModel;
  }

  async unloadModel(): Promise<void> {
    if (this.worker) {
      try {
        await this.sendToWorker({ type: 'unload-model' });
      } catch {
        // Ignore teardown failures
      }
    }
    this.loadedModel = null;
    this.actualProvider = 'uninitialized';
  }

  cancelProcessing(): void {
    this.cancelled = true;
  }

  async processTile(
    source: ImageData,
    tile: TileRect,
    expectedScale: number
  ): Promise<{ outputData: Float32Array; outWidth: number; outHeight: number; durationMs: number; actualProvider: 'webgpu' | 'wasm' }> {
    const tileRgba = extractTileImageData(source, tile);
    const inputTensorData = imageDataToNCHWFloat32(tileRgba, tile.inputW, tile.inputH);
    const res = await this.sendToWorker(
      {
        type: 'run-tile',
        inputData: inputTensorData,
        width: tile.inputW,
        height: tile.inputH,
        expectedScale,
      },
      [inputTensorData.buffer]
    );
    if (!res.ok || res.type !== 'tile-result') {
      throw new Error('Unexpected response while running tile inference.');
    }
    return {
      outputData: res.outputData,
      outWidth: res.outWidth,
      outHeight: res.outHeight,
      durationMs: res.durationMs,
      actualProvider: res.actualProvider,
    };
  }

  async enhanceImage(opts: {
    file: File | Blob;
    targetScale: UpscaleTarget;
    settings: AppSettings;
    onProgress: (progress: ProcessingProgress) => void;
    onAdaptiveAdjust?: (message: string) => void;
    presetId?: import('../types/app').EnhancementPresetId;
    bypassMemoryWarning?: boolean;
  }): Promise<EnhancedResult> {
    if (!this.loadedModel) {
      throw this.createAppError('NO_MODEL_LOADED', 'No AI model loaded', 'Load a verified or imported ONNX model from AI Models before enhancing.');
    }
    if (this.processing) {
      throw this.createAppError('INFERENCE_FAILED', 'Processing already in progress', 'Wait for the current job to finish or cancel it first.');
    }

    const hw = this.hardware ?? (await this.initialize());
    const startTime = performance.now();
    this.cancelled = false;
    this.processing = true;

    try {
      opts.onProgress({
        phase: 'preprocessing',
        percent: 2,
        currentTile: 0,
        totalTiles: 0,
        currentStage: 1,
        totalStages: 1,
        elapsedMs: 0,
        estimatedRemainingMs: null,
        message: 'Decoding image locally in browser memory…',
      });

      const { imageData: originalData } = await decodeImageFileToImageData(opts.file);

      const safety = assessMemorySafety({
        inputWidth: originalData.width,
        inputHeight: originalData.height,
        targetScale: opts.targetScale,
        maxInputMegapixels: opts.settings.maxInputMegapixels,
        maxOutputPixels: opts.settings.maxOutputPixels,
        isMobile: hw.isMobile,
      });

      if (!safety.safe && !opts.bypassMemoryWarning) {
        throw this.createAppError(
          'IMAGE_TOO_LARGE',
          'Image exceeds safe memory limits',
          safety.messages.join(' ')
        );
      }

      const plan = planUpscalePipeline({
        inputWidth: originalData.width,
        inputHeight: originalData.height,
        targetScale: opts.targetScale,
        modelNativeScale: this.loadedModel.nativeUpscaleFactor,
        supportsTwoStage8x: this.loadedModel.supportsTwoStage8x,
        enableTwoStage8x: opts.settings.enableTwoStage8x,
      });

      if (opts.targetScale === 8 && this.loadedModel.nativeUpscaleFactor === 4 && !opts.settings.enableTwoStage8x) {
        throw this.createAppError(
          'INFERENCE_FAILED',
          'Two-stage 8× pipeline disabled',
          'Enable two-stage 8× processing in Settings to run sequential 4× passes, or select 4× output.'
        );
      }

      if (opts.targetScale === 8 && this.loadedModel.nativeUpscaleFactor === 2) {
        throw this.createAppError(
          'INFERENCE_FAILED',
          'Unsupported 8× pipeline for 2× model',
          'Load a native 4× model to run the validated two-stage 8× pipeline.'
        );
      }

      const activeProvider = this.actualProvider === 'webgpu' ? 'webgpu' : 'wasm';
      const initialTileSize =
        opts.settings.tileSize > 0
          ? clampTileSize(opts.settings.tileSize)
          : getRecommendedTileSize({
              isMobile: hw.isMobile,
              hasWebGpu: hw.webGpuAvailable,
              deviceMemoryGB: hw.deviceMemoryGB,
              provider: activeProvider,
            });

      const candidateTileSizes = [initialTileSize, 192, 128, 96, 64]
        .filter((v, idx, arr) => v <= initialTileSize && arr.indexOf(v) === idx)
        .sort((a, b) => b - a);

      let workingData = originalData;
      let totalTilesProcessed = 0;
      let totalInferenceMs = 0;
      let tileSizeUsed = initialTileSize;
      let tileSizeAdapted = false;

      for (let stageIdx = 0; stageIdx < plan.stages.length; stageIdx++) {
        const stage = plan.stages[stageIdx];
        const stageScale = stage.scale;
        const outW = Math.round(workingData.width * stageScale);
        const outH = Math.round(workingData.height * stageScale);

        let stageCompleted = false;
        let lastStageErr: unknown = null;

        for (let attempt = 0; attempt < candidateTileSizes.length; attempt++) {
          const currentTileSize = candidateTileSizes[attempt];
          if (attempt > 0) {
            tileSizeAdapted = true;
            opts.onAdaptiveAdjust?.(
              `Adjusted tile size from ${tileSizeUsed}px to ${currentTileSize}px after memory pressure.`
            );
          }
          tileSizeUsed = currentTileSize;

          const tilePlan = buildTilePlan(
            workingData.width,
            workingData.height,
            currentTileSize,
            opts.settings.tileOverlap
          );

          const accumulator = new TileAccumulator(outW, outH);
          const stageTileDurations: number[] = [];
          let stageTilesAttempted = 0;
          let stageInfMs = 0;

          try {
            for (let i = 0; i < tilePlan.tiles.length; i++) {
              if (this.cancelled) {
                throw this.createAppError(
                  'PROCESSING_CANCELLED',
                  'Processing cancelled',
                  'Enhancement was stopped and temporary buffers were released.'
                );
              }

              const tile = tilePlan.tiles[i];
              const elapsedMs = performance.now() - startTime;
              const avgTileMs =
                stageTileDurations.length > 0
                  ? stageTileDurations.reduce((a, b) => a + b, 0) / stageTileDurations.length
                  : null;
              const remainingThisStage = avgTileMs !== null ? (tilePlan.tiles.length - i) * avgTileMs : null;

              const stageBase = (stageIdx / plan.stages.length) * 88;
              const stageSpan = 88 / plan.stages.length;
              const pct = 5 + stageBase + (i / tilePlan.tiles.length) * stageSpan;

              opts.onProgress({
                phase: 'processing-tiles',
                percent: Math.min(93, Math.round(pct)),
                currentTile: i + 1,
                totalTiles: tilePlan.tiles.length,
                currentStage: stageIdx + 1,
                totalStages: plan.stages.length,
                elapsedMs,
                estimatedRemainingMs: remainingThisStage,
                message: `Stage ${stageIdx + 1}/${plan.stages.length} · Tile ${i + 1} of ${tilePlan.tiles.length} (${currentTileSize}px) on ${activeProvider.toUpperCase()}`,
              });

              const result = await this.processTile(workingData, tile, stageScale);
              stageTileDurations.push(result.durationMs);
              stageInfMs += result.durationMs;
              stageTilesAttempted++;
              accumulator.blendTile(result.outputData, tile, stageScale, opts.settings.tileOverlap);

              // Yield briefly to keep UI responsive during CPU/WASM workloads
              await new Promise((resolve) => setTimeout(resolve, 0));
            }

            opts.onProgress({
              phase: 'reassembling',
              percent: Math.round(93),
              currentTile: tilePlan.tiles.length,
              totalTiles: tilePlan.tiles.length,
              currentStage: stageIdx + 1,
              totalStages: plan.stages.length,
              elapsedMs: performance.now() - startTime,
              estimatedRemainingMs: null,
              message: 'Blending overlapping tile borders…',
            });

            workingData = accumulator.finalizeToImageData();
            totalTilesProcessed += stageTilesAttempted;
            totalInferenceMs += stageInfMs;
            stageCompleted = true;
            break;
          } catch (stageErr) {
            lastStageErr = stageErr;
            const errCode = (stageErr as { code?: string })?.code;
            if (errCode === 'INSUFFICIENT_MEMORY' && attempt < candidateTileSizes.length - 1 && !this.cancelled) {
              continue;
            }
            throw stageErr;
          } finally {
            accumulator.dispose();
          }
        }

        if (!stageCompleted) {
          throw lastStageErr ?? new Error('Stage processing did not complete.');
        }
      }

      opts.onProgress({
        phase: 'postprocessing',
        percent: 96,
        currentTile: totalTilesProcessed,
        totalTiles: totalTilesProcessed,
        currentStage: plan.stages.length,
        totalStages: plan.stages.length,
        elapsedMs: performance.now() - startTime,
        estimatedRemainingMs: null,
        message: 'Encoding enhanced output image locally…',
      });

      if (workingData.width !== plan.finalWidth || workingData.height !== plan.finalHeight) {
        workingData = resizeImageDataHighQuality(workingData, plan.finalWidth, plan.finalHeight);
      }

      if (opts.settings.preserveTransparency) {
        applyPreservedAlpha(workingData.data, originalData, workingData.width, workingData.height);
      }

      const blob = await imageDataToBlob(workingData, 'image/png', 1);
      const objectUrl = URL.createObjectURL(blob);
      const totalDurationMs = performance.now() - startTime;

      const enhanced: EnhancedResult = {
        objectUrl,
        blob,
        width: workingData.width,
        height: workingData.height,
        mimeType: 'image/png',
        durationMs: totalDurationMs,
        modelLoadMs: this.loadedModel.loadDurationMs,
        inferenceMs: totalInferenceMs,
        tilesProcessed: totalTilesProcessed,
        tileSizeUsed,
        tileSizeAdapted,
        providerUsed: activeProvider,
        modelId: this.loadedModel.modelId,
        modelName: this.loadedModel.displayName,
        scaleFactor: opts.targetScale,
        stageCount: plan.stages.length,
        presetUsed: opts.presetId ?? 'balanced',
      };

      opts.onProgress({
        phase: 'completed',
        percent: 100,
        currentTile: totalTilesProcessed,
        totalTiles: totalTilesProcessed,
        currentStage: plan.stages.length,
        totalStages: plan.stages.length,
        elapsedMs: totalDurationMs,
        estimatedRemainingMs: 0,
        message: `Completed in ${(totalDurationMs / 1000).toFixed(1)}s on ${activeProvider.toUpperCase()}.`,
      });

      if (opts.settings.autoUnloadAfterRun) {
        await this.unloadModel();
      }

      return enhanced;
    } catch (err) {
      if (this.isAppError(err)) {
        throw err;
      }
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : String(err);
      if (code === 'UNSUPPORTED_OPERATORS') {
        throw this.createAppError('UNSUPPORTED_OPERATORS', 'Unsupported model operators', msg, undefined, this.actualProvider === 'webgpu');
      }
      if (code === 'INSUFFICIENT_MEMORY') {
        throw this.createAppError('INSUFFICIENT_MEMORY', 'Insufficient memory', 'Browser ran out of memory during inference. Try a smaller tile size or CPU mode.', msg);
      }
      if (code === 'WEBGPU_UNAVAILABLE') {
        throw this.createAppError('WEBGPU_UNAVAILABLE', 'WebGPU unavailable', msg, undefined, true);
      }
      throw this.createAppError('INFERENCE_FAILED', 'Inference failed', msg, undefined, this.actualProvider === 'webgpu');
    } finally {
      this.processing = false;
      this.cancelled = false;
    }
  }

  private createAppError(
    code: AppError['code'],
    title: string,
    message: string,
    detail?: string,
    offerWasmFallback = false
  ): AppError {
    return {
      code,
      title,
      message,
      detail,
      offerWasmFallback,
      timestamp: Date.now(),
    };
  }

  private isAppError(err: unknown): err is AppError {
    return Boolean(err && typeof err === 'object' && 'code' in err && 'title' in err && 'timestamp' in err);
  }

  dispose(): void {
    this.cancelled = true;
    for (const [, entry] of this.pending) {
      entry.reject(new Error('AI engine disposed.'));
    }
    this.pending.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.loadedModel = null;
    this.actualProvider = 'uninitialized';
  }
}

export const aiEngine = new AIEngine();
