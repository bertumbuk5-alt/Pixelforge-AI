import { useCallback, useEffect, useState } from 'react';
import { MODEL_REGISTRY } from '../models/modelRegistry';
import type {
  DownloadProgress,
  ModelCategory,
  ModelDefinition,
  StoredModelRecord,
} from '../models/modelTypes';
import type { StorageEstimateInfo } from '../types/app';
import { dbStorage } from '../storage/IndexedDBStorage';
import { modelCache } from '../storage/ModelCache';
import { modelLoader } from '../engine/ModelLoader';

export type StoredModelMeta = Omit<StoredModelRecord, 'blob'>;

export function useModels() {
  const [storedModels, setStoredModels] = useState<StoredModelMeta[]>([]);
  const [downloads, setDownloads] = useState<Record<string, DownloadProgress>>({});
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateInfo>({
    supported: false,
    usageBytes: 0,
    quotaBytes: 0,
    modelsBytes: 0,
    historyCount: 0,
    benchmarksCount: 0,
    retainedResultsCount: 0,
    retainedResultsBytes: 0,
  });
  const [isPersisted, setIsPersisted] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);

  const refresh = useCallback(async () => {
    const avail = await dbStorage.isAvailable();
    setStorageAvailable(avail);
    if (!avail) return;
    try {
      const [metas, estimate, persisted] = await Promise.all([
        dbStorage.listModelsMetadata(),
        modelCache.getStorageEstimate(),
        modelCache.isPersisted(),
      ]);
      setStoredModels(metas);
      setStorageEstimate(estimate);
      setIsPersisted(persisted);
    } catch {
      setStorageAvailable(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const startDownload = useCallback(
    async (model: ModelDefinition) => {
      try {
        await modelLoader.downloadModel(model, (progress) => {
          setDownloads((prev) => ({ ...prev, [model.id]: progress }));
        });
        await refresh();
      } catch {
        // Error/pause/cancel state already pushed into downloads map via onProgress
      }
    },
    [refresh]
  );

  const pauseDownload = useCallback((modelId: string) => {
    modelLoader.pauseDownload(modelId);
  }, []);

  const cancelDownload = useCallback((modelId: string) => {
    modelLoader.cancelDownload(modelId);
    setDownloads((prev) => {
      const next = { ...prev };
      delete next[modelId];
      return next;
    });
  }, []);

  const deleteModel = useCallback(
    async (modelId: string) => {
      await dbStorage.deleteModel(modelId);
      setDownloads((prev) => {
        const next = { ...prev };
        delete next[modelId];
        return next;
      });
      await refresh();
    },
    [refresh]
  );

  const importLocalModel = useCallback(
    async (opts: {
      file: File;
      displayName?: string;
      nativeUpscaleFactor: 2 | 4;
      expectedSha256?: string;
      category?: ModelCategory;
    }) => {
      const record = await modelLoader.importLocalOnnxModel(opts);
      await refresh();
      return record;
    },
    [refresh]
  );

  const requestPersistence = useCallback(async () => {
    const granted = await modelCache.requestPersistentStorage();
    setIsPersisted(granted);
    await refresh();
    return granted;
  }, [refresh]);

  const clearAllModels = useCallback(async () => {
    await dbStorage.clearAllModels();
    await refresh();
  }, [refresh]);

  const getStoredModelRecord = useCallback(async (modelId: string) => {
    return dbStorage.getModel(modelId);
  }, []);

  // Merge static registry models with user-imported local ONNX models
  const localModelDefs: ModelDefinition[] = storedModels
    .filter((s) => s.isLocalImport)
    .map((s) => ({
      id: s.modelId,
      displayName: s.displayName,
      version: s.version,
      description: `User-imported local ONNX model (${s.fileName}). Stored persistently in your browser IndexedDB.`,
      category: s.category ?? 'custom-local',
      configStatus: 'local',
      downloadUrl: null,
      sourcePageUrl: null,
      fileName: s.fileName,
      fileSizeBytes: s.sizeBytes,
      fileSizeApprox: false,
      sha256: s.sha256Actual,
      supportedProviders: s.supportedProviders,
      nativeUpscaleFactor: s.nativeUpscaleFactor,
      supportsTwoStage8x: s.supportsTwoStage8x,
      inputSpec: {
        layout: 'NCHW',
        dtype: 'float32',
        shape: '[1, 3, H, W]',
        valueRange: '0.0 to 1.0 (RGB)',
      },
      outputSpec: {
        layout: 'NCHW',
        dtype: 'float32',
        shape: `[1, 3, ${s.nativeUpscaleFactor}×H, ${s.nativeUpscaleFactor}×W]`,
        valueRange: '0.0 to 1.0 (clamped RGB)',
      },
      license: s.license,
      licenseUrl: null,
      notes: 'Imported directly from your device. Never uploaded to any server.',
      strengths: ['Runs locally from your own imported ONNX file', 'Stored privately in browser IndexedDB'],
      weaknesses: ['Operator compatibility depends on your exported ONNX opset'],
      idealUseCases: ['Custom or fine-tuned super-resolution workflows'],
      speedCharacteristics: 'Depends on your model architecture and active execution provider.',
      qualityCharacteristics: 'Depends on your imported model weights.',
      hardwareRequirements: 'Verify locally using Benchmark or Hardware Diagnostics.',
      compatibilityNotes: s.sha256Expected
        ? s.checksumVerified
          ? 'Matches user-supplied SHA-256 checksum.'
          : 'Checksum mismatch — reinstall or re-import.'
        : 'Verification pending — no external reference checksum provided.',
      updateCheckNote: 'Local import (no remote source).',
      browserVerified: true,
      addedAt: s.downloadedAt,
    }));

  const allModels = [...MODEL_REGISTRY, ...localModelDefs];

  return {
    allModels,
    storedModels,
    downloads,
    storageEstimate,
    isPersisted,
    storageAvailable,
    refresh,
    startDownload,
    pauseDownload,
    cancelDownload,
    deleteModel,
    importLocalModel,
    requestPersistence,
    clearAllModels,
    getStoredModelRecord,
  };
}
