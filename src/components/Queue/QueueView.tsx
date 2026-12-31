import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Clock,
  Download,
  ListOrdered,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  BenchmarkRecord,
  EnhancedResult,
  EnhancementPresetId,
  QueueJob,
  UpscaleTarget,
} from '../../types/app';
import type { ModelDefinition } from '../../models/modelTypes';
import type { StoredModelMeta } from '../../hooks/useModels';
import { formatBytes, formatDimensions, formatDuration } from '../../utils/formatters';
import { estimateDurationFromBenchmarks } from '../../utils/etaEstimator';
import { useLanguage } from '../../i18n/LanguageContext';

interface QueueViewProps {
  jobs: QueueJob[];
  isRunning: boolean;
  models: ModelDefinition[];
  storedModels: StoredModelMeta[];
  benchmarks: BenchmarkRecord[];
  defaultModelId: string;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddFiles: (files: File[], modelId: string, scale: UpscaleTarget, preset: EnhancementPresetId) => Promise<number>;
  onRemoveJob: (id: string) => void;
  onMoveJob: (id: string, dir: 'up' | 'down') => void;
  onRetryJob: (id: string) => void;
  onCancelJob: (id: string) => void;
  onStartQueue: () => void;
  onStopQueue: () => void;
  onClearFinished: () => void;
  onExportCompletedBatch: (filenameTemplate?: string) => number;
  onNotify: (msg: string, tone: 'info' | 'success' | 'warning' | 'error') => void;
  onGoToMarketplace: () => void;
}

const STATUS_COLORS: Record<QueueJob['status'], string> = {
  waiting: 'text-[#9DA4B3]',
  preparing: 'text-[#8CA4FF]',
  processing: 'text-[#8CA4FF]',
  completed: 'text-emerald-400',
  failed: 'text-red-300',
  cancelled: 'text-amber-300',
};

export function QueueView({
  jobs,
  isRunning,
  models,
  storedModels,
  benchmarks,
  defaultModelId,
  settings,
  onUpdateSettings,
  onAddFiles,
  onRemoveJob,
  onMoveJob,
  onRetryJob,
  onCancelJob,
  onStartQueue,
  onStopQueue,
  onClearFinished,
  onExportCompletedBatch,
  onNotify,
  onGoToMarketplace,
}: QueueViewProps) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedModelId, setSelectedModelId] = useState(
    storedModels[0]?.modelId ?? defaultModelId
  );
  const [targetScale, setTargetScale] = useState<UpscaleTarget>(4);

  const storedSet = new Set(storedModels.map((m) => m.modelId));
  const waitingJobs = jobs.filter((j) => j.status === 'waiting');
  const waitingCount = waitingJobs.length;
  const completedCount = jobs.filter((j) => j.status === 'completed').length;

  // Aggregate real benchmark-driven ETA across waiting jobs (#16)
  let totalEstimatedMs = 0;
  let etaMatchedJobs = 0;
  for (const j of waitingJobs) {
    const est = estimateDurationFromBenchmarks({
      benchmarks,
      modelId: j.modelId,
      inputWidth: j.width,
      inputHeight: j.height,
      targetScale: j.targetScale,
      executionMode: settings.executionMode,
    });
    if (est.available && est.estimatedMs !== null) {
      totalEstimatedMs += est.estimatedMs;
      etaMatchedJobs++;
    }
  }

  const notifSupported = typeof Notification !== 'undefined';
  const notifPermission = notifSupported ? Notification.permission : 'denied';

  const handleToggleNotify = async () => {
    if (!notifSupported) {
      onNotify(t.queue.notifyUnsupported, 'warning');
      return;
    }
    if (settings.queueNotificationsEnabled) {
      onUpdateSettings({ queueNotificationsEnabled: false });
      return;
    }
    if (Notification.permission === 'granted') {
      onUpdateSettings({ queueNotificationsEnabled: true });
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        onUpdateSettings({ queueNotificationsEnabled: true });
        onNotify(`${t.queue.notifyLabel}: ${t.queue.notifyGranted}`, 'success');
      } else {
        onUpdateSettings({ queueNotificationsEnabled: false });
        onNotify(t.queue.notifyDenied, 'warning');
      }
    } catch {
      onNotify(t.queue.notifyDenied, 'warning');
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const added = await onAddFiles(files, selectedModelId, targetScale, 'balanced');
    if (added > 0) {
      onNotify(`Added ${added} image${added === 1 ? '' : 's'} to queue.`, 'success');
    } else {
      onNotify('No readable image files found in selection.', 'warning');
    }
  };

  const canStart = waitingCount > 0 && storedModels.length > 0 && !isRunning;

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            {t.queue.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            {t.queue.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleNotify()}
            aria-pressed={settings.queueNotificationsEnabled && notifPermission === 'granted'}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              settings.queueNotificationsEnabled && notifPermission === 'granted'
                ? 'border-[#4F6EF7]/50 bg-[#181E30] text-[#9FB3FF]'
                : 'border-[#2C3140] bg-[#161922] text-[#9DA4B3] hover:text-white'
            }`}
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            {t.queue.notifyLabel}
          </button>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                const count = onExportCompletedBatch(settings.exportFilenameTemplate);
                if (count > 0) onNotify(`Started export for ${count} completed image${count === 1 ? '' : 's'}.`, 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#323747] bg-[#1D202A] px-3 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#252A38] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t.queue.exportCompleted(completedCount)}
            </button>
          )}
          {jobs.some((j) => j.status === 'completed' || j.status === 'failed' || j.status === 'cancelled') && (
            <button
              type="button"
              onClick={onClearFinished}
              className="rounded-md border border-[#2C3140] bg-[#161922] px-3 py-2 text-xs font-medium text-[#9DA4B3] hover:text-white whitespace-nowrap shrink-0"
            >
              {t.queue.clearFinished}
            </button>
          )}
        </div>
      </div>

      {/* Add Bar */}
      <section className="mt-6 flex flex-col gap-4 rounded-lg border border-[#23262F] bg-[#14161B] p-5 md:flex-row md:items-end md:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="queue-model" className="block text-xs text-[#8E95A5]">
              Model for new jobs
            </label>
            <select
              id="queue-model"
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE]"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} {storedSet.has(m.id) ? '(Installed)' : '(Not installed)'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="queue-scale" className="block text-xs text-[#8E95A5]">
              Target scale
            </label>
            <select
              id="queue-scale"
              value={targetScale}
              onChange={(e) => setTargetScale(Number(e.target.value) as UpscaleTarget)}
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE]"
            >
              <option value={2}>2×</option>
              <option value={4}>4×</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-[#32384A] bg-[#1D202A] px-3.5 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#272B38] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-[#7F9BFA]" aria-hidden="true" />
            Add Images
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={onStopQueue}
              className="inline-flex items-center gap-2 rounded-md border border-red-500/40 bg-[#231519] px-4 py-2 text-xs font-semibold text-red-200 hover:bg-[#2F1B20] whitespace-nowrap shrink-0"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              Stop Queue
            </button>
          ) : (
            <button
              type="button"
              disabled={!canStart}
              onClick={onStartQueue}
              className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#607DF9] disabled:cursor-not-allowed disabled:bg-[#272B38] disabled:text-[#7A8194] whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Start Queue ({waitingCount})
            </button>
          )}
        </div>
      </section>

      {storedModels.length === 0 && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-amber-500/30 bg-[#1B1812] px-4 py-2.5 text-xs text-amber-200">
          <span>{t.queue.installFirst}</span>
          <button
            type="button"
            onClick={onGoToMarketplace}
            className="font-medium text-amber-300 hover:underline whitespace-nowrap shrink-0"
          >
            {t.queue.openMarketplace}
          </button>
        </div>
      )}

      {waitingCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#23262F] bg-[#111319] px-4 py-2.5 text-xs text-[#9AA1B1]">
          <span className="inline-flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-[#7F9BFA]" aria-hidden="true" />
            {t.queue.totalEtaLabel}:{' '}
            <strong className="font-mono text-[#E6E8EE]">
              {etaMatchedJobs > 0 ? `~${formatDuration(totalEstimatedMs)}` : '—'}
            </strong>
          </span>
          <span className="text-[11px] text-[#788092]">
            {etaMatchedJobs > 0
              ? `${etaMatchedJobs}/${waitingCount} jobs matched local benchmark data`
              : t.queue.noBenchmarkNote}
          </span>
        </div>
      )}

      {/* Job List */}
      <section className="mt-6">
        {jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#262A35] bg-[#14161B] px-6 py-14 text-center">
            <ListOrdered className="h-6 w-6 text-[#6F8DF9]" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#DCE0EA]">{t.queue.emptyTitle}</p>
            <p className="mt-1 max-w-md text-xs text-[#858D9F]">
              {t.queue.emptySubtitle}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#20232D] rounded-lg border border-[#23262F] bg-[#14161B]">
            {jobs.map((job, idx) => {
              const statusColor = STATUS_COLORS[job.status];
              const statusLabel = t.queue.status[job.status];
              const modelName =
                models.find((m) => m.id === job.modelId)?.displayName ?? job.modelId;
              const isActive = job.status === 'preparing' || job.status === 'processing';
              return (
                <article key={job.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="truncate text-sm font-medium text-[#F1F3F8]">
                        {job.fileName}
                      </span>
                      <span className={`text-xs font-medium ${statusColor}`}>{statusLabel}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8A91A3] font-mono tabular-nums">
                      <span>{formatDimensions(job.width, job.height)}</span>
                      <span>·</span>
                      <span>{job.targetScale}×</span>
                      <span>·</span>
                      <span>{formatBytes(job.fileSizeBytes)}</span>
                      <span>·</span>
                      <span className="font-sans">{modelName}</span>
                    </div>
                    <p className="text-xs text-[#9AA1B1]">
                      {job.errorMessage ? job.errorMessage : job.statusMessage}
                    </p>
                    {isActive && (
                      <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[#222631]">
                        <div
                          className="pf-progress-active h-full bg-[#4F6EF7] transition-[width] duration-150"
                          style={{
                            width: job.progressIndeterminate ? '100%' : `${Math.max(4, job.progressPercent)}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {job.status === 'waiting' && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveJob(job.id, 'up')}
                          aria-label={`Move ${job.fileName} up`}
                          className="rounded border border-[#2C3140] p-1.5 text-[#9DA4B3] hover:text-white disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === jobs.length - 1}
                          onClick={() => onMoveJob(job.id, 'down')}
                          aria-label={`Move ${job.fileName} down`}
                          className="rounded border border-[#2C3140] p-1.5 text-[#9DA4B3] hover:text-white disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {(job.status === 'failed' || job.status === 'cancelled') && (
                      <button
                        type="button"
                        onClick={() => onRetryJob(job.id)}
                        className="inline-flex items-center gap-1 rounded border border-[#323747] bg-[#191C24] px-2.5 py-1.5 text-xs text-[#DCE0EA] hover:bg-[#232834]"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Retry
                      </button>
                    )}
                    {(job.status === 'waiting' || isActive) && (
                      <button
                        type="button"
                        onClick={() => onCancelJob(job.id)}
                        className="inline-flex items-center gap-1 rounded border border-[#323747] bg-[#191C24] px-2.5 py-1.5 text-xs text-[#C8B2B6] hover:text-red-200"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        Cancel
                      </button>
                    )}
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onRemoveJob(job.id)}
                        aria-label={`Remove ${job.fileName} from queue`}
                        className="rounded border border-[#2C3140] p-1.5 text-[#8E95A5] hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="mt-4 text-xs text-[#737B8E]">
        Note: Because browser tabs can suspend background work when minimized, keep this tab active while running large queues.
      </p>
    </main>
  );
}

export type _UnusedEnhancedResult = EnhancedResult;
