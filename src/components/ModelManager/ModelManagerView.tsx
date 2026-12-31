import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  HardDrive,
  Layers,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DownloadProgress, ModelCategory, ModelDefinition } from '../../models/modelTypes';
import type { StorageEstimateInfo } from '../../types/app';
import type { StoredModelMeta } from '../../hooks/useModels';
import type { LoadedModelInfo } from '../../engine/AIEngine';
import { formatBytes, truncateHash } from '../../utils/formatters';
import { evaluateModelVerification } from '../../utils/modelVerification';
import { useLanguage } from '../../i18n/LanguageContext';

const CATEGORY_LABELS: Record<ModelCategory, string> = {
  'general-photo': 'General Photo',
  'subtle-upscale': 'Subtle 2× Upscale',
  'compact-fast': 'Compact / Fast',
  anime: 'Anime',
  denoise: 'Denoise',
  dejpeg: 'DeJPEG',
  'face-restore': 'Face Restore',
  'custom-local': 'Local Import',
};

const FILTER_GROUPS: Array<{
  id: 'all' | 'upscale' | 'anime' | 'denoise' | 'dejpeg' | 'face-restore';
  label: string;
  match: (c: ModelCategory) => boolean;
}> = [
  { id: 'all', label: 'All', match: () => true },
  {
    id: 'upscale',
    label: 'Upscale',
    match: (c) => c === 'general-photo' || c === 'subtle-upscale' || c === 'compact-fast' || c === 'custom-local',
  },
  { id: 'anime', label: 'Anime', match: (c) => c === 'anime' },
  { id: 'denoise', label: 'Denoise', match: (c) => c === 'denoise' },
  { id: 'dejpeg', label: 'DeJPEG', match: (c) => c === 'dejpeg' },
  { id: 'face-restore', label: 'Face Restore', match: (c) => c === 'face-restore' },
];

interface ModelManagerViewProps {
  models: ModelDefinition[];
  storedModels: StoredModelMeta[];
  downloads: Record<string, DownloadProgress>;
  storageEstimate: StorageEstimateInfo;
  isPersisted: boolean;
  storageAvailable: boolean;
  loadedModel: LoadedModelInfo | null;
  modelLoading: boolean;
  favoriteModelId: string | null;
  onToggleFavorite: (modelId: string) => void;
  onDownload: (model: ModelDefinition) => void;
  onPauseDownload: (modelId: string) => void;
  onCancelDownload: (modelId: string) => void;
  onLoadModel: (modelId: string) => void;
  onUnloadModel: () => void;
  onDeleteModel: (modelId: string) => void;
  onImportLocalModel: (opts: {
    file: File;
    displayName?: string;
    nativeUpscaleFactor: 2 | 4;
    expectedSha256?: string;
    category?: ModelCategory;
  }) => Promise<void>;
  onRequestPersistence: () => void;
}

export function ModelManagerView({
  models,
  storedModels,
  downloads,
  storageEstimate,
  isPersisted,
  storageAvailable,
  loadedModel,
  modelLoading,
  favoriteModelId,
  onToggleFavorite,
  onDownload,
  onPauseDownload,
  onCancelDownload,
  onLoadModel,
  onUnloadModel,
  onDeleteModel,
  onImportLocalModel,
  onRequestPersistence,
}: ModelManagerViewProps) {
  const { t } = useLanguage();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importName, setImportName] = useState('');
  const [importCategory, setImportCategory] = useState<ModelCategory>('anime');
  const [importScale, setImportScale] = useState<2 | 4>(4);
  const [importHash, setImportHash] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(models[0]?.id ?? null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'upscale' | 'anime' | 'denoise' | 'dejpeg' | 'face-restore'>('all');

  const storedMap = new Map(storedModels.map((m) => [m.modelId, m]));
  const currentFilter = FILTER_GROUPS.find((f) => f.id === activeFilter) ?? FILTER_GROUPS[0];
  const filteredModels = models.filter((m) => currentFilter.match(m.category));

  const quotaPct =
    storageEstimate.supported && storageEstimate.quotaBytes > 0
      ? Math.min(100, (storageEstimate.usageBytes / storageEstimate.quotaBytes) * 100)
      : 0;

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    setImportError(null);
    setImportSuccess(null);
    try {
      await onImportLocalModel({
        file,
        displayName: importName || undefined,
        nativeUpscaleFactor: importScale,
        expectedSha256: importHash || undefined,
        category: importCategory,
      });
      setImportSuccess(`Imported "${file.name}" into browser IndexedDB storage.`);
      setImportName('');
      setImportHash('');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import local ONNX model.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            {t.marketplace.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            {t.marketplace.subtitle}
          </p>
        </div>
        <div className="text-xs text-[#8E95A5]">
          {storedModels.length} stored locally · {loadedModel ? `Active: ${loadedModel.displayName}` : 'No model loaded'}
        </div>
      </div>

      {/* Storage Quota Strip */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-[#E6E8EE]">
              <HardDrive className="h-4 w-4 text-[#7F9BFA]" aria-hidden="true" />
              <span>Local Browser Storage (IndexedDB)</span>
            </div>
            <div className="text-xs text-[#989FAE] font-mono tabular-nums">
              Models: {formatBytes(storageEstimate.modelsBytes)}
              {storageEstimate.supported && storageEstimate.quotaBytes > 0
                ? ` · Browser usage: ${formatBytes(storageEstimate.usageBytes)} / ${formatBytes(storageEstimate.quotaBytes)} (${quotaPct.toFixed(1)}%)`
                : ' · Quota estimate unavailable in this browser'}
            </div>
            {!storageAvailable && (
              <p className="text-xs text-red-300">
                IndexedDB is unavailable or blocked. Local model persistence is disabled.
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[#9DA4B3]">
              {isPersisted ? 'Persistent storage granted' : 'Best-effort storage (may be evicted)'}
            </span>
            {!isPersisted && storageAvailable && (
              <button
                type="button"
                onClick={onRequestPersistence}
                className="rounded-md border border-[#323747] bg-[#1D202A] px-3 py-1.5 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#252A38] whitespace-nowrap shrink-0"
              >
                Request Persistence
              </button>
            )}
          </div>
        </div>
        {storageEstimate.supported && storageEstimate.quotaBytes > 0 && (
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#222631]">
            <div
              className="h-full bg-[#4F6EF7] transition-[width] duration-300"
              style={{ width: `${Math.max(0.5, quotaPct)}%` }}
            />
          </div>
        )}
      </section>

      {/* Model Marketplace List */}
      <section className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-sm font-semibold text-[#D6DAE4]">
            {t.marketplace.availableModels}
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#14161B] p-1 border border-[#23262F]">
            {FILTER_GROUPS.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2B3040] text-[#F1F3F8]'
                      : 'text-[#8F96A6] hover:text-[#DCE0EA]'
                  }`}
                >
                  {f.id === 'all' ? t.marketplace.allCategories : f.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 divide-y divide-[#20232D] rounded-lg border border-[#23262F] bg-[#14161B]">
          {filteredModels.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[#8E95A5]">
              {t.marketplace.emptyFilter}
            </div>
          ) : filteredModels.map((model) => {
            const stored = storedMap.get(model.id);
            const dl = downloads[model.id];
            const verification = evaluateModelVerification(model, stored);
            const isLoaded = loadedModel?.modelId === model.id;
            const isFavorite = favoriteModelId === model.id;
            const isExpanded = expandedId === model.id;
            const dlPercent =
              dl && dl.totalBytes && dl.totalBytes > 0
                ? Math.min(100, Math.round((dl.bytesReceived / dl.totalBytes) * 100))
                : 0;

            return (
              <article key={model.id} className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="font-display text-[15px] font-semibold text-[#F1F3F8]">
                        {model.displayName}
                      </h3>
                      <span className="text-xs text-[#7E98F9] font-medium">
                        {CATEGORY_LABELS[model.category]}
                      </span>
                      <span className="text-xs text-[#8E95A5]">
                        {model.version} · Native {model.nativeUpscaleFactor}×
                        {model.supportsTwoStage8x ? ' (8× via 2-stage)' : ''} ·{' '}
                        {model.fileSizeBytes
                          ? formatBytes(model.fileSizeBytes, model.fileSizeApprox)
                          : 'Size unknown'}
                      </span>
                    </div>

                    <p className="max-w-3xl text-[13px] leading-relaxed text-[#9CA3B3]">
                      {model.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#82899A]">
                      <span>
                        Providers:{' '}
                        <span className="font-mono text-[#C5CAD6]">
                          {model.supportedProviders.map((p) => p.toUpperCase()).join(' / ')}
                        </span>
                      </span>
                      <span>License: {model.license}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          verification.status === 'verified'
                            ? 'text-emerald-400'
                            : verification.status === 'checksum-failed' ||
                              verification.status === 'incompatible'
                            ? 'text-red-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {verification.status === 'verified' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {verification.label}
                      </span>
                      {model.sourcePageUrl && (
                        <a
                          href={model.sourcePageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#7E98F9] hover:text-[#A3B6FC]"
                        >
                          Source
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] font-mono text-[#7C8395]">
                      <span title={model.sha256 ?? undefined}>
                        SHA-256: {truncateHash(model.sha256, 12, 10)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : model.id)}
                        className="inline-flex items-center gap-1 font-sans text-xs font-medium text-[#9CA3B3] hover:text-[#F1F3F8]"
                      >
                        {isExpanded ? 'Hide guide & details' : 'Model guide & details'}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 grid gap-4 border-t border-[#20232D] pt-4 text-xs text-[#A5ACBC] md:grid-cols-2">
                        <div className="space-y-2.5">
                          <div>
                            <h4 className="font-semibold text-[#D6DAE4]">Strengths</h4>
                            <ul className="mt-1 list-disc space-y-1 pl-4 text-[#9AA1B1]">
                              {model.strengths.map((s) => (
                                <li key={s}>{s}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4 className="font-semibold text-[#D6DAE4]">Weaknesses</h4>
                            <ul className="mt-1 list-disc space-y-1 pl-4 text-[#9AA1B1]">
                              {model.weaknesses.map((w) => (
                                <li key={w}>{w}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4 className="font-semibold text-[#D6DAE4]">Ideal Use Cases</h4>
                            <ul className="mt-1 list-disc space-y-1 pl-4 text-[#9AA1B1]">
                              {model.idealUseCases.map((u) => (
                                <li key={u}>{u}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <div className="space-y-2.5">
                          <div>
                            <h4 className="font-semibold text-[#D6DAE4]">Speed &amp; Quality Characteristics</h4>
                            <p className="mt-1 text-[#9AA1B1]">Speed: {model.speedCharacteristics}</p>
                            <p className="mt-1 text-[#9AA1B1]">Quality: {model.qualityCharacteristics}</p>
                          </div>
                          <div>
                            <h4 className="font-semibold text-[#D6DAE4]">Hardware &amp; Compatibility</h4>
                            <p className="mt-1 text-[#9AA1B1]">{model.hardwareRequirements}</p>
                            <p className="mt-1 text-[#8A91A3]">{model.compatibilityNotes}</p>
                          </div>
                          <div>
                            <h4 className="font-semibold text-[#D6DAE4]">Tensor Spec &amp; Updates</h4>
                            <p className="mt-1 font-mono text-[11px] text-[#9AA1B1]">
                              {model.inputSpec.shape} → {model.outputSpec.shape} ({model.inputSpec.dtype})
                            </p>
                            <p className="mt-1 text-[#8A91A3]">{model.updateCheckNote}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Active Download / Error Feedback */}
                    {dl && dl.status !== 'completed' && dl.status !== 'cancelled' && (
                      <div className="mt-3 max-w-xl space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className={dl.status === 'error' ? 'text-red-300' : 'text-[#CBD0DC]'}>
                            {dl.message}
                          </span>
                          <span className="font-mono tabular-nums text-[#8F96A6]">
                            {formatBytes(dl.bytesReceived)}
                            {dl.totalBytes ? ` / ${formatBytes(dl.totalBytes)}` : ''}
                            {dl.speedBytesPerSec > 0 ? ` · ${formatBytes(dl.speedBytesPerSec)}/s` : ''}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#222631]">
                          <div
                            className={`h-full transition-[width] duration-150 ${
                              dl.status === 'error'
                                ? 'bg-red-500'
                                : dl.status === 'verifying'
                                ? 'pf-progress-active bg-[#7C6BF5]'
                                : 'pf-progress-active bg-[#4F6EF7]'
                            }`}
                            style={{ width: `${dl.status === 'verifying' ? 100 : dlPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions column */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 lg:justify-end">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(model.id)}
                      aria-pressed={isFavorite}
                      aria-label={isFavorite ? `Remove ${model.displayName} from favorites` : `Mark ${model.displayName} as favorite`}
                      title={isFavorite ? 'Favorite model' : 'Set as favorite'}
                      className={`inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border transition-colors ${
                        isFavorite
                          ? 'border-amber-400/40 bg-amber-500/12 text-amber-300'
                          : 'border-[#303543] bg-[#191C24] text-[#8F96A6] hover:text-[#F1F3F8]'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                    </button>

                    {stored ? (
                      <>
                        {isLoaded ? (
                          <button
                            type="button"
                            onClick={onUnloadModel}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#4F6EF7]/50 bg-[#4F6EF7]/15 px-3.5 py-2 text-xs font-medium text-[#BFD0FF] transition-colors hover:bg-[#4F6EF7]/25 whitespace-nowrap shrink-0"
                          >
                            Unload ({loadedModel?.actualProvider.toUpperCase()})
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={modelLoading || !verification.canExecute}
                            onClick={() => onLoadModel(model.id)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#4F6EF7] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
                          >
                            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                            Load Model
                          </button>
                        )}
                        {verification.canDownload && (
                          <button
                            type="button"
                            onClick={() => onDownload(model)}
                            title="Redownload and re-verify model integrity"
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#303543] bg-[#191C24] px-3 py-2 text-xs font-medium text-[#C5CBD9] transition-colors hover:bg-[#232834] whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            Reinstall
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteModel(model.id)}
                          aria-label={`Delete ${model.displayName} from local storage`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#303543] bg-[#191C24] px-3 py-2 text-xs font-medium text-[#D6ABB1] transition-colors hover:border-red-500/40 hover:bg-[#23171A] hover:text-red-200 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </>
                    ) : dl?.status === 'downloading' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onPauseDownload(model.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#323747] bg-[#1D202A] px-3 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#262B39] whitespace-nowrap shrink-0"
                        >
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          Pause
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelDownload(model.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#323747] bg-[#191C24] px-3 py-2 text-xs font-medium text-[#9DA4B3] hover:text-white whitespace-nowrap shrink-0"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </button>
                      </>
                    ) : dl?.status === 'paused' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onDownload(model)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#4F6EF7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#607DF9] whitespace-nowrap shrink-0"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Resume
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelDownload(model.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#323747] bg-[#191C24] px-3 py-2 text-xs font-medium text-[#9DA4B3] hover:text-white whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </>
                    ) : verification.canDownload ? (
                      <button
                        type="button"
                        disabled={!storageAvailable}
                        onClick={() => onDownload(model)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#4F6EF7] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {dl?.status === 'error' ? 'Retry Download' : 'Download Model'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E39] bg-[#181A22] px-3.5 py-2 text-xs font-medium text-[#7A8194] cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {verification.label}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Local ONNX File Importer */}
      <section className="mt-8 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
              {t.marketplace.importTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#989FAE]">
              {t.marketplace.importSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#8D95A6] shrink-0">
            <ShieldCheck className="h-3.5 w-3.5 text-[#6F8DF9]" aria-hidden="true" />
            <span>{t.marketplace.staysLocal}</span>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-4">
          <div>
            <label htmlFor="local-model-category" className="block text-xs text-[#9DA4B3]">
              {t.marketplace.importCategory}
            </label>
            <select
              id="local-model-category"
              value={importCategory}
              onChange={(e) => setImportCategory(e.target.value as ModelCategory)}
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
            >
              <option value="anime">Anime</option>
              <option value="denoise">Denoise</option>
              <option value="dejpeg">DeJPEG</option>
              <option value="face-restore">Face Restore</option>
              <option value="general-photo">General Photo</option>
              <option value="custom-local">Custom / Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="local-model-name" className="block text-xs text-[#9DA4B3]">
              {t.marketplace.importName}
            </label>
            <input
              id="local-model-name"
              type="text"
              value={importName}
              onChange={(e) => setImportName(e.target.value)}
              placeholder="e.g. RealESRGAN Anime 4x"
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE] placeholder-[#656C7E] outline-none focus:border-[#4F6EF7]"
            />
          </div>

          <div>
            <label htmlFor="local-model-scale" className="block text-xs text-[#9DA4B3]">
              {t.marketplace.importScale}
            </label>
            <select
              id="local-model-scale"
              value={importScale}
              onChange={(e) => setImportScale(Number(e.target.value) as 2 | 4)}
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
            >
              <option value={4}>4× native output</option>
              <option value={2}>2× native output</option>
            </select>
          </div>

          <div>
            <label htmlFor="local-model-sha" className="block text-xs text-[#9DA4B3]">
              {t.marketplace.importSha}
            </label>
            <input
              id="local-model-sha"
              type="text"
              value={importHash}
              onChange={(e) => setImportHash(e.target.value)}
              placeholder="64-character hex checksum"
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 font-mono text-xs text-[#E6E8EE] placeholder-[#656C7E] outline-none focus:border-[#4F6EF7]"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".onnx"
            className="sr-only"
            aria-label="Select local ONNX model file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void handleImportFile(f);
            }}
          />
          <button
            type="button"
            disabled={importing || !storageAvailable}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-[#32384A] bg-[#1D202A] px-4 py-2 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#272B38] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#7F9BFA]" aria-hidden="true" />
            {importing ? 'Hashing & Importing…' : 'Choose .onnx File'}
          </button>

          {importError && <span className="text-xs text-red-300">{importError}</span>}
          {importSuccess && <span className="text-xs text-emerald-300">{importSuccess}</span>}
        </div>
      </section>
    </main>
  );
}
