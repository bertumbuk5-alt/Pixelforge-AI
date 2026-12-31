import { useCallback, useEffect, useState } from 'react';
import { aiEngine, type LoadedModelInfo } from '../engine/AIEngine';
import type {
  ActualExecutionProvider,
  AppError,
  AppSettings,
  EnhancedResult,
  ExecutionMode,
  ProcessingProgress,
  UpscaleTarget,
} from '../types/app';
import type { StoredModelRecord } from '../models/modelTypes';

const INITIAL_PROGRESS: ProcessingProgress = {
  phase: 'idle',
  percent: 0,
  currentTile: 0,
  totalTiles: 0,
  currentStage: 0,
  totalStages: 0,
  elapsedMs: 0,
  estimatedRemainingMs: null,
  message: 'Ready',
};

export function useAIEngine() {
  const [loadedModel, setLoadedModel] = useState<LoadedModelInfo | null>(null);
  const [actualProvider, setActualProvider] = useState<ActualExecutionProvider>('uninitialized');
  const [modelLoading, setModelLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<ProcessingProgress>(INITIAL_PROGRESS);
  const [lastError, setLastError] = useState<AppError | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      // Do not dispose singleton aggressively in StrictMode double mount
    };
  }, []);

  const loadModel = useCallback(async (record: StoredModelRecord, mode: ExecutionMode) => {
    setModelLoading(true);
    setLastError(null);
    setFallbackNotice(null);
    setProgress({
      phase: 'loading-model',
      percent: 10,
      currentTile: 0,
      totalTiles: 0,
      currentStage: 0,
      totalStages: 0,
      elapsedMs: 0,
      estimatedRemainingMs: null,
      message: `Loading ${record.displayName} into ${mode.toUpperCase()} runtime…`,
    });

    try {
      const info = await aiEngine.loadModel(record, mode);
      setLoadedModel(info);
      setActualProvider(info.actualProvider);
      if (info.fallbackReason) {
        setFallbackNotice(info.fallbackReason);
      }
      setProgress({
        ...INITIAL_PROGRESS,
        message: `Loaded on ${info.actualProvider.toUpperCase()}`,
      });
      return info;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      const code = (err as { code?: string })?.code;
      const appErr: AppError = {
        code:
          code === 'UNSUPPORTED_OPERATORS'
            ? 'UNSUPPORTED_OPERATORS'
            : code === 'MODEL_INVALID'
            ? 'MODEL_INVALID'
            : code === 'SHA256_MISMATCH'
            ? 'SHA256_MISMATCH'
            : code === 'INSUFFICIENT_MEMORY'
            ? 'INSUFFICIENT_MEMORY'
            : code === 'WEBGPU_UNAVAILABLE' || mode === 'gpu'
            ? 'WEBGPU_UNAVAILABLE'
            : 'INFERENCE_FAILED',
        title: mode === 'gpu' ? 'WebGPU model initialization failed' : 'Model failed to load',
        message: raw,
        offerWasmFallback: mode !== 'cpu' && code !== 'SHA256_MISMATCH',
        timestamp: Date.now(),
      };
      setLastError(appErr);
      setProgress({ ...INITIAL_PROGRESS, phase: 'error', message: appErr.title });
      throw appErr;
    } finally {
      setModelLoading(false);
    }
  }, []);

  const unloadModel = useCallback(async () => {
    await aiEngine.unloadModel();
    setLoadedModel(null);
    setActualProvider('uninitialized');
    setFallbackNotice(null);
    setProgress(INITIAL_PROGRESS);
  }, []);

  const runEnhancement = useCallback(
    async (opts: {
      file: File | Blob;
      targetScale: UpscaleTarget;
      settings: AppSettings;
      presetId?: import('../types/app').EnhancementPresetId;
      onAdaptiveAdjust?: (message: string) => void;
      bypassMemoryWarning?: boolean;
    }): Promise<EnhancedResult | null> => {
      setIsProcessing(true);
      setLastError(null);
      try {
        const result = await aiEngine.enhanceImage({
          file: opts.file,
          targetScale: opts.targetScale,
          settings: opts.settings,
          presetId: opts.presetId,
          onAdaptiveAdjust: opts.onAdaptiveAdjust,
          bypassMemoryWarning: opts.bypassMemoryWarning,
          onProgress: (p) => setProgress(p),
        });
        setLoadedModel(aiEngine.getLoadedModel());
        setActualProvider(aiEngine.getActualProvider());
        return result;
      } catch (err) {
        const appErr = err as AppError;
        setLastError(appErr);
        setProgress((prev) => ({
          ...prev,
          phase: appErr.code === 'PROCESSING_CANCELLED' ? 'cancelled' : 'error',
          message: appErr.title,
        }));
        return null;
      } finally {
        setIsProcessing(false);
      }
    },
    []
  );

  const cancel = useCallback(() => {
    aiEngine.cancelProcessing();
  }, []);

  const clearError = useCallback(() => {
    setLastError(null);
  }, []);

  const clearFallbackNotice = useCallback(() => {
    setFallbackNotice(null);
  }, []);

  return {
    loadedModel,
    actualProvider,
    modelLoading,
    isProcessing,
    progress,
    lastError,
    fallbackNotice,
    loadModel,
    unloadModel,
    runEnhancement,
    cancel,
    clearError,
    clearFallbackNotice,
  };
}
