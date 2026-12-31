import { useCallback, useRef, useState } from 'react';
import { aiEngine } from '../engine/AIEngine';
import { dbStorage } from '../storage/IndexedDBStorage';
import { detectImageMimeFromName } from '../utils/imageValidation';
import { formatFilenameFromTemplate } from '../utils/filenameTemplate';
import type {
  AppSettings,
  EnhancedResult,
  EnhancementPresetId,
  QueueJob,
  UpscaleTarget,
} from '../types/app';

async function probeImageDims(file: File): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = url;
    });
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function useQueue() {
  const [jobs, setJobs] = useState<QueueJob[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const stopRequestedRef = useRef(false);
  const jobsRef = useRef<QueueJob[]>([]);
  jobsRef.current = jobs;

  const updateJob = useCallback((id: string, patch: Partial<QueueJob>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const addFiles = useCallback(
    async (files: File[], modelId: string, targetScale: UpscaleTarget, presetId: EnhancementPresetId) => {
      const added: QueueJob[] = [];
      for (const file of files) {
        try {
          const dims = await probeImageDims(file);
          added.push({
            id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            file,
            fileName: file.name,
            fileSizeBytes: file.size,
            width: dims.width,
            height: dims.height,
            mimeType: detectImageMimeFromName(file),
            targetScale,
            modelId,
            presetId,
            status: 'waiting',
            progressPercent: 0,
            progressIndeterminate: false,
            statusMessage: 'Waiting in queue',
            createdAt: Date.now(),
          });
        } catch {
          // Skip unreadable files
        }
      }
      if (added.length > 0) {
        setJobs((prev) => [...prev, ...added]);
      }
      return added.length;
    },
    []
  );

  const removeJob = useCallback((id: string) => {
    setJobs((prev) => {
      const target = prev.find((j) => j.id === id);
      if (target?.result?.objectUrl) URL.revokeObjectURL(target.result.objectUrl);
      return prev.filter((j) => j.id !== id);
    });
  }, []);

  const moveJob = useCallback((id: string, direction: 'up' | 'down') => {
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, item);
      return copy;
    });
  }, []);

  const retryJob = useCallback((id: string) => {
    updateJob(id, {
      status: 'waiting',
      progressPercent: 0,
      progressIndeterminate: false,
      statusMessage: 'Queued for retry',
      errorMessage: undefined,
    });
  }, [updateJob]);

  const cancelJob = useCallback(
    (id: string) => {
      if (activeJobId === id) {
        aiEngine.cancelProcessing();
      } else {
        updateJob(id, {
          status: 'cancelled',
          progressPercent: 0,
          progressIndeterminate: false,
          statusMessage: 'Cancelled before processing',
        });
      }
    },
    [activeJobId, updateJob]
  );

  const stopQueue = useCallback(() => {
    stopRequestedRef.current = true;
    aiEngine.cancelProcessing();
  }, []);

  const clearFinished = useCallback(() => {
    setJobs((prev) => {
      for (const j of prev) {
        if ((j.status === 'completed' || j.status === 'cancelled' || j.status === 'failed') && j.result?.objectUrl) {
          URL.revokeObjectURL(j.result.objectUrl);
        }
      }
      return prev.filter((j) => j.status === 'waiting' || j.status === 'preparing' || j.status === 'processing');
    });
  }, []);

  const startQueue = useCallback(
    async (opts: {
      settings: AppSettings;
      onJobCompleted: (job: QueueJob, result: EnhancedResult) => Promise<void> | void;
      onNotify?: (msg: string, tone: 'info' | 'success' | 'warning' | 'error') => void;
    }) => {
      if (isRunning) return;
      stopRequestedRef.current = false;
      setIsRunning(true);

      try {
        let completedInRun = 0;
        let failedInRun = 0;
        while (!stopRequestedRef.current) {
          const next = jobsRef.current.find((j) => j.status === 'waiting');
          if (!next) break;

          setActiveJobId(next.id);
          updateJob(next.id, {
            status: 'preparing',
            progressPercent: 0,
            progressIndeterminate: true,
            statusMessage: 'Preparing model locally…',
            startedAt: Date.now(),
            errorMessage: undefined,
          });

          try {
            const loaded = aiEngine.getLoadedModel();
            if (!loaded || loaded.modelId !== next.modelId) {
              const record = await dbStorage.getModel(next.modelId);
              if (!record) {
                throw new Error('Selected model is not downloaded locally.');
              }
              await aiEngine.loadModel(record, opts.settings.executionMode);
            }

            if (stopRequestedRef.current) {
              updateJob(next.id, {
                status: 'cancelled',
                progressIndeterminate: false,
                statusMessage: 'Cancelled',
              });
              break;
            }

            updateJob(next.id, {
              status: 'processing',
              progressPercent: 2,
              progressIndeterminate: false,
              statusMessage: 'Starting local inference…',
            });

            const result = await aiEngine.enhanceImage({
              file: next.file,
              targetScale: next.targetScale,
              settings: opts.settings,
              presetId: next.presetId,
              onAdaptiveAdjust: (m) => opts.onNotify?.(m, 'warning'),
              onProgress: (p) => {
                updateJob(next.id, {
                  status: 'processing',
                  progressPercent: p.percent,
                  progressIndeterminate: p.totalTiles === 0,
                  statusMessage: p.message,
                });
              },
            });

            updateJob(next.id, {
              status: 'completed',
              progressPercent: 100,
              progressIndeterminate: false,
              statusMessage: `Completed in ${(result.durationMs / 1000).toFixed(1)}s on ${result.providerUsed.toUpperCase()}`,
              result,
              completedAt: Date.now(),
            });

            completedInRun++;
            await opts.onJobCompleted(next, result);
          } catch (err) {
            const code = (err as { code?: string })?.code;
            const msg = err instanceof Error ? err.message : (err as { message?: string })?.message ?? 'Job failed.';
            if (code === 'PROCESSING_CANCELLED') {
              updateJob(next.id, {
                status: 'cancelled',
                progressIndeterminate: false,
                statusMessage: 'Cancelled by user',
              });
            } else {
              failedInRun++;
              updateJob(next.id, {
                status: 'failed',
                progressIndeterminate: false,
                statusMessage: 'Failed',
                errorMessage: msg,
              });
            }
          }
        }

        // Optional Browser Notification API alert (#18)
        if (
          opts.settings.queueNotificationsEnabled &&
          (completedInRun > 0 || failedInRun > 0) &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            const body =
              opts.settings.language === 'id'
                ? `${completedInRun} selesai${failedInRun > 0 ? `, ${failedInRun} gagal` : ''}.`
                : `${completedInRun} completed${failedInRun > 0 ? `, ${failedInRun} failed` : ''}.`;
            new Notification('PIXELFORGE AI', {
              body,
              icon: '/pwa-192x192.png',
            });
          } catch {
            // Ignore notification errors in restricted contexts
          }
        }
      } finally {
        setActiveJobId(null);
        setIsRunning(false);
        stopRequestedRef.current = false;
      }
    },
    [isRunning, updateJob]
  );

  const exportCompletedBatch = useCallback(
    (filenameTemplate?: string) => {
      const done = jobs.filter((j) => j.status === 'completed' && j.result);
      if (done.length === 0) return 0;
      done.forEach((job, idx) => {
        if (!job.result) return;
        setTimeout(() => {
          const url = URL.createObjectURL(job.result!.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = formatFilenameFromTemplate(filenameTemplate, {
            originalName: job.fileName,
            modelName: job.result!.modelName,
            scaleFactor: job.result!.scaleFactor,
            mimeType: job.result!.mimeType,
            width: job.result!.width,
            height: job.result!.height,
          });
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, idx * 250);
      });
      return done.length;
    },
    [jobs]
  );

  return {
    jobs,
    isRunning,
    activeJobId,
    addFiles,
    removeJob,
    moveJob,
    retryJob,
    cancelJob,
    stopQueue,
    clearFinished,
    startQueue,
    exportCompletedBatch,
  };
}
