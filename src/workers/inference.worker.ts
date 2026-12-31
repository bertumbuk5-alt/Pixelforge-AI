/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/webgpu';

export type WorkerRequest =
  | { id: number; type: 'configure'; wasmPaths: string; numThreads: number }
  | {
      id: number;
      type: 'load-model';
      modelBuffer: ArrayBuffer;
      requestedMode: 'auto' | 'gpu' | 'cpu';
      webGpuAvailable: boolean;
    }
  | {
      id: number;
      type: 'run-tile';
      inputData: Float32Array;
      width: number;
      height: number;
      expectedScale: number;
    }
  | { id: number; type: 'unload-model' };

export type WorkerResponse =
  | {
      id: number;
      ok: true;
      type: 'configured';
    }
  | {
      id: number;
      ok: true;
      type: 'model-loaded';
      actualProvider: 'webgpu' | 'wasm';
      fellBackToWasm: boolean;
      fallbackReason: string | null;
      inputName: string;
      outputName: string;
      inputNames: string[];
      outputNames: string[];
    }
  | {
      id: number;
      ok: true;
      type: 'tile-result';
      outputData: Float32Array;
      outWidth: number;
      outHeight: number;
      durationMs: number;
      actualProvider: 'webgpu' | 'wasm';
    }
  | { id: number; ok: true; type: 'model-unloaded' }
  | {
      id: number;
      ok: false;
      code: string;
      error: string;
      detail?: string;
    };

let currentSession: ort.InferenceSession | null = null;
let currentProvider: 'webgpu' | 'wasm' = 'wasm';
let currentInputName = '';
let currentOutputName = '';

function configureEnv(wasmPaths: string, numThreads: number) {
  ort.env.wasm.wasmPaths = wasmPaths;
  ort.env.wasm.simd = true;
  ort.env.wasm.numThreads = Math.max(1, numThreads);
  // Keep proxy false inside worker since we are already running off the main thread
  ort.env.wasm.proxy = false;
}

configureEnv('/ort/', 1);

async function releaseCurrentSession() {
  if (currentSession) {
    try {
      await currentSession.release();
    } catch {
      // Ignore release errors during teardown
    }
    currentSession = null;
  }
  currentInputName = '';
  currentOutputName = '';
}

function classifyOrtError(err: unknown): { code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('out of memory') || lower.includes('oom') || lower.includes('allocation')) {
    return { code: 'INSUFFICIENT_MEMORY', message: raw };
  }
  if (lower.includes('not implemented') || lower.includes('unsupported') || lower.includes('operator') || lower.includes('opset')) {
    return { code: 'UNSUPPORTED_OPERATORS', message: raw };
  }
  if (lower.includes('protobuf') || lower.includes('invalid') || lower.includes('parse') || lower.includes('corrupt')) {
    return { code: 'MODEL_INVALID', message: raw };
  }
  if (lower.includes('webgpu') || lower.includes('gpu') || lower.includes('adapter')) {
    return { code: 'WEBGPU_UNAVAILABLE', message: raw };
  }
  return { code: 'INFERENCE_FAILED', message: raw };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.type === 'configure') {
      configureEnv(msg.wasmPaths, msg.numThreads);
      const res: WorkerResponse = { id: msg.id, ok: true, type: 'configured' };
      self.postMessage(res);
      return;
    }

    if (msg.type === 'unload-model') {
      await releaseCurrentSession();
      const res: WorkerResponse = { id: msg.id, ok: true, type: 'model-unloaded' };
      self.postMessage(res);
      return;
    }

    if (msg.type === 'load-model') {
      await releaseCurrentSession();

      const modelBytes = new Uint8Array(msg.modelBuffer);
      let fellBackToWasm = false;
      let fallbackReason: string | null = null;
      let actualProvider: 'webgpu' | 'wasm' = 'wasm';

      const tryCreateSession = async (provider: 'webgpu' | 'wasm') => {
        const sessionOptions: ort.InferenceSession.SessionOptions = {
          executionProviders: [provider],
          graphOptimizationLevel: provider === 'webgpu' ? 'basic' : 'all',
        };
        return ort.InferenceSession.create(modelBytes, sessionOptions);
      };

      if (msg.requestedMode === 'cpu') {
        currentSession = await tryCreateSession('wasm');
        actualProvider = 'wasm';
      } else if (msg.requestedMode === 'gpu') {
        if (!msg.webGpuAvailable) {
          throw new Error('WebGPU is not available in this browser environment. Switch to Auto or CPU (WASM) mode.');
        }
        currentSession = await tryCreateSession('webgpu');
        actualProvider = 'webgpu';
      } else {
        // Auto mode: attempt WebGPU if available, verify, else fall back explicitly to WASM
        if (msg.webGpuAvailable) {
          try {
            currentSession = await tryCreateSession('webgpu');
            actualProvider = 'webgpu';
          } catch (gpuErr) {
            const gpuMsg = gpuErr instanceof Error ? gpuErr.message : String(gpuErr);
            fellBackToWasm = true;
            fallbackReason = `WebGPU initialization failed (${gpuMsg}). Switched to CPU (WASM).`;
            currentSession = await tryCreateSession('wasm');
            actualProvider = 'wasm';
          }
        } else {
          fellBackToWasm = false;
          fallbackReason = 'WebGPU unavailable on this browser; using CPU (WASM).';
          currentSession = await tryCreateSession('wasm');
          actualProvider = 'wasm';
        }
      }

      currentProvider = actualProvider;
      currentInputName = currentSession.inputNames[0] ?? 'input';
      currentOutputName = currentSession.outputNames[0] ?? 'output';

      const res: WorkerResponse = {
        id: msg.id,
        ok: true,
        type: 'model-loaded',
        actualProvider,
        fellBackToWasm,
        fallbackReason,
        inputName: currentInputName,
        outputName: currentOutputName,
        inputNames: [...currentSession.inputNames],
        outputNames: [...currentSession.outputNames],
      };
      self.postMessage(res);
      return;
    }

    if (msg.type === 'run-tile') {
      if (!currentSession) {
        const res: WorkerResponse = {
          id: msg.id,
          ok: false,
          code: 'NO_MODEL_LOADED',
          error: 'No ONNX model session is currently loaded.',
        };
        self.postMessage(res);
        return;
      }

      const start = performance.now();
      const inputTensor = new ort.Tensor('float32', msg.inputData, [1, 3, msg.height, msg.width]);
      let outputs: Record<string, ort.Tensor> | null = null;

      try {
        outputs = await currentSession.run({ [currentInputName]: inputTensor });
        const outputTensor = outputs[currentOutputName] ?? outputs[Object.keys(outputs)[0]];
        if (!outputTensor) {
          throw new Error('Model returned no output tensor.');
        }

        const dims = outputTensor.dims;
        let outH = Math.round(msg.height * msg.expectedScale);
        let outW = Math.round(msg.width * msg.expectedScale);
        if (dims.length === 4) {
          outH = Number(dims[2]);
          outW = Number(dims[3]);
        }

        // Copy out before disposing tensor so transferable buffer belongs solely to result
        const raw = outputTensor.data as Float32Array;
        const copy = new Float32Array(raw.length);
        copy.set(raw);

        const durationMs = performance.now() - start;
        const res: WorkerResponse = {
          id: msg.id,
          ok: true,
          type: 'tile-result',
          outputData: copy,
          outWidth: outW,
          outHeight: outH,
          durationMs,
          actualProvider: currentProvider,
        };
        self.postMessage(res, [copy.buffer]);
      } finally {
        try {
          inputTensor.dispose();
        } catch {
          // Ignore disposal errors
        }
        if (outputs) {
          for (const key of Object.keys(outputs)) {
            try {
              outputs[key].dispose();
            } catch {
              // Ignore disposal errors
            }
          }
        }
      }
      return;
    }
  } catch (err) {
    const classified = classifyOrtError(err);
    const res: WorkerResponse = {
      id: msg.id,
      ok: false,
      code: classified.code,
      error: classified.message,
    };
    self.postMessage(res);
  }
};
