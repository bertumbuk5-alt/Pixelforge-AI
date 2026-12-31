import { useCallback, useEffect, useState } from 'react';
import { dbStorage } from '../storage/IndexedDBStorage';
import type { EnhancedResult, HistoryRecord } from '../types/app';

export function useHistory() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const list = await dbStorage.listHistory();
    setRecords(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const recordCompletion = useCallback(
    async (opts: {
      fileName: string;
      inputWidth: number;
      inputHeight: number;
      result: EnhancedResult;
      retainResult: boolean;
      source: 'workspace' | 'queue' | 'lab';
    }) => {
      const id = `hist_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let savedResult = false;
      if (opts.retainResult) {
        try {
          await dbStorage.saveRetainedResult({
            historyId: id,
            mimeType: opts.result.mimeType,
            sizeBytes: opts.result.blob.size,
            savedAt: Date.now(),
            blob: opts.result.blob,
          });
          savedResult = true;
        } catch {
          savedResult = false;
        }
      }

      const entry: HistoryRecord = {
        id,
        fileName: opts.fileName,
        inputWidth: opts.inputWidth,
        inputHeight: opts.inputHeight,
        outputWidth: opts.result.width,
        outputHeight: opts.result.height,
        modelId: opts.result.modelId,
        modelName: opts.result.modelName,
        scaleFactor: opts.result.scaleFactor,
        presetId: opts.result.presetUsed,
        executionProvider: opts.result.providerUsed,
        tileSizeUsed: opts.result.tileSizeUsed,
        tilesProcessed: opts.result.tilesProcessed,
        durationMs: opts.result.durationMs,
        inferenceMs: opts.result.inferenceMs,
        completedAt: Date.now(),
        resultRetained: savedResult,
        resultBytes: savedResult ? opts.result.blob.size : 0,
        source: opts.source,
      };
      await dbStorage.saveHistoryRecord(entry);
      await refresh();
      return entry;
    },
    [refresh]
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      await dbStorage.deleteHistoryRecord(id);
      await refresh();
    },
    [refresh]
  );

  const clearHistory = useCallback(async () => {
    await dbStorage.clearHistory();
    await refresh();
  }, [refresh]);

  const clearRetainedResults = useCallback(async () => {
    await dbStorage.clearRetainedResults();
    await refresh();
  }, [refresh]);

  const getRetainedBlob = useCallback(async (historyId: string) => {
    const rec = await dbStorage.getRetainedResult(historyId);
    return rec?.blob ?? null;
  }, []);

  return {
    records,
    loading,
    refresh,
    recordCompletion,
    deleteEntry,
    clearHistory,
    clearRetainedResults,
    getRetainedBlob,
  };
}
