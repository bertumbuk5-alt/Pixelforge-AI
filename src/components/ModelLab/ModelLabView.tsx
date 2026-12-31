import { useEffect, useState } from 'react';
import { FlaskConical, Loader2, Play, Square, Star, Upload } from 'lucide-react';
import { aiEngine } from '../../engine/AIEngine';
import { dbStorage } from '../../storage/IndexedDBStorage';
import type {
  AppSettings,
  EnhancedResult,
  ImageMetadata,
  UpscaleTarget,
} from '../../types/app';
import type { ModelDefinition } from '../../models/modelTypes';
import type { StoredModelMeta } from '../../hooks/useModels';
import { formatDimensions, formatDuration } from '../../utils/formatters';

interface LabResult {
  modelId: string;
  modelName: string;
  result?: EnhancedResult;
  error?: string;
}

interface ModelLabViewProps {
  workspaceImage: ImageMetadata | null;
  workspaceImageFile: File | null;
  models: ModelDefinition[];
  storedModels: StoredModelMeta[];
  settings: AppSettings;
  favoriteModelId: string | null;
  onToggleFavorite: (modelId: string) => void;
  onGoToMarketplace: () => void;
  onRunComplete: (opts: {
    fileName: string;
    inputWidth: number;
    inputHeight: number;
    result: EnhancedResult;
  }) => Promise<void> | void;
}

export function ModelLabView({
  workspaceImage,
  workspaceImageFile,
  models,
  storedModels,
  settings,
  favoriteModelId,
  onToggleFavorite,
  onGoToMarketplace,
  onRunComplete,
}: ModelLabViewProps) {
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [customMeta, setCustomMeta] = useState<{ name: string; width: number; height: number; url: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => storedModels.slice(0, 2).map((m) => m.modelId));
  const [targetScale, setTargetScale] = useState<UpscaleTarget>(4);
  const [running, setRunning] = useState(false);
  const [activeModelName, setActiveModelName] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [results, setResults] = useState<LabResult[]>([]);

  useEffect(() => {
    return () => {
      if (customMeta?.url) URL.revokeObjectURL(customMeta.url);
    };
  }, [customMeta?.url]);

  useEffect(() => {
    return () => {
      for (const r of results) {
        if (r.result?.objectUrl) URL.revokeObjectURL(r.result.objectUrl);
      }
    };
  }, [results]);

  const activeFile = customFile ?? workspaceImageFile;
  const activePreviewUrl = customMeta?.url ?? workspaceImage?.objectUrl ?? null;
  const activeName = customMeta?.name ?? workspaceImage?.name ?? null;
  const activeW = customMeta?.width ?? workspaceImage?.width ?? 0;
  const activeH = customMeta?.height ?? workspaceImage?.height ?? 0;

  const storedSet = new Set(storedModels.map((m) => m.modelId));
  const installedDefs = models.filter((m) => storedSet.has(m.id));

  const toggleModel = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleChooseFile = async (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image'));
        el.src = url;
      });
      if (customMeta?.url) URL.revokeObjectURL(customMeta.url);
      setCustomFile(file);
      setCustomMeta({
        name: file.name,
        width: img.naturalWidth,
        height: img.naturalHeight,
        url,
      });
      setResults([]);
    } catch {
      URL.revokeObjectURL(url);
    }
  };

  const runComparison = async () => {
    if (!activeFile || selectedIds.length === 0 || running) return;
    setRunning(true);
    setResults([]);
    const collected: LabResult[] = [];

    try {
      for (const modelId of selectedIds) {
        const def = models.find((m) => m.id === modelId);
        const name = def?.displayName ?? modelId;
        setActiveModelName(name);
        setStatusMessage(`Loading ${name} locally…`);
        try {
          const rec = await dbStorage.getModel(modelId);
          if (!rec) throw new Error('Model not found in local IndexedDB storage.');
          await aiEngine.loadModel(rec, settings.executionMode);
          const safeScale: UpscaleTarget =
            rec.nativeUpscaleFactor === 2 && targetScale === 8 ? 2 : targetScale;
          const res = await aiEngine.enhanceImage({
            file: activeFile,
            targetScale: safeScale,
            settings,
            presetId: 'balanced',
            onProgress: (p) => setStatusMessage(`${name}: ${p.message}`),
          });
          collected.push({ modelId, modelName: name, result: res });
          setResults([...collected]);
          await onRunComplete({
            fileName: activeName ?? 'lab-image',
            inputWidth: activeW,
            inputHeight: activeH,
            result: res,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Run failed.';
          collected.push({ modelId, modelName: name, error: msg });
          setResults([...collected]);
        }
      }
    } finally {
      setRunning(false);
      setActiveModelName(null);
      setStatusMessage('');
    }
  };

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            Model Lab
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            Run one source image sequentially through installed local models and compare real outputs, timings, dimensions, and execution providers side-by-side.
          </p>
        </div>
      </div>

      {/* Controls */}
      <section className="mt-6 grid gap-5 rounded-lg border border-[#23262F] bg-[#14161B] p-5 lg:grid-cols-[1fr_1.4fr]">
        {/* Source selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
              Source Image
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#7E98F9] hover:text-[#A3B6FC]">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Choose image
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handleChooseFile(f);
                }}
              />
            </label>
          </div>
          {activePreviewUrl ? (
            <div className="flex items-center gap-3 rounded-md border border-[#262A35] bg-[#101218] p-2.5">
              <img
                src={activePreviewUrl}
                alt={activeName ?? 'Lab source'}
                className="h-14 w-14 rounded object-cover bg-[#090A0D]"
              />
              <div className="min-w-0 text-xs">
                <p className="truncate font-medium text-[#E6E8EE]">{activeName}</p>
                <p className="mt-0.5 font-mono tabular-nums text-[#8E95A5]">
                  {formatDimensions(activeW, activeH)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#70788A]">
                  {customFile ? 'Custom lab image' : 'Using current Workspace image'}
                </p>
              </div>
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-[#2C3140] bg-[#101218] p-4 text-xs text-[#858D9F]">
              No image selected. Open one in Workspace or pick an image above to start a comparison.
            </p>
          )}

          <div className="flex items-center justify-between pt-1">
            <label htmlFor="lab-scale" className="text-xs text-[#8E95A5]">
              Target scale
            </label>
            <select
              id="lab-scale"
              value={targetScale}
              onChange={(e) => setTargetScale(Number(e.target.value) as UpscaleTarget)}
              className="rounded-md border border-[#2C303D] bg-[#191C24] px-2.5 py-1 text-xs text-[#E6E8EE]"
            >
              <option value={2}>2×</option>
              <option value={4}>4×</option>
            </select>
          </div>
        </div>

        {/* Model selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
              Installed Models to Compare
            </h2>
            <button
              type="button"
              onClick={onGoToMarketplace}
              className="text-xs font-medium text-[#7E98F9] hover:text-[#A3B6FC]"
            >
              Get Models
            </button>
          </div>

          {installedDefs.length === 0 ? (
            <div className="rounded-md border border-dashed border-[#2C3140] bg-[#101218] p-4 text-xs text-[#8E95A5]">
              No models are stored locally yet. Download a verified model or import a local <span className="font-mono">.onnx</span> file in Model Marketplace to run side-by-side comparisons.
            </div>
          ) : (
            <div className="space-y-2">
              {installedDefs.map((m) => {
                const checked = selectedIds.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? 'border-[#4F6EF7]/60 bg-[#181E2E] text-[#F1F3F8]'
                        : 'border-[#262A35] bg-[#101218] text-[#B5BCCB] hover:border-[#343A4A]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModel(m.id)}
                        className="h-3.5 w-3.5 accent-[#4F6EF7]"
                      />
                      <span className="truncate font-medium">{m.displayName}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#8E95A5] shrink-0">
                      Native {m.nativeUpscaleFactor}×
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {running ? (
              <button
                type="button"
                onClick={() => aiEngine.cancelProcessing()}
                className="inline-flex items-center gap-2 rounded-md border border-red-500/40 bg-[#231519] px-4 py-2 text-xs font-medium text-red-200 hover:bg-[#2F1B20]"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                Stop Run
              </button>
            ) : (
              <button
                type="button"
                disabled={!activeFile || selectedIds.length === 0}
                onClick={() => void runComparison()}
                className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] disabled:cursor-not-allowed disabled:bg-[#272B38] disabled:text-[#7A8194]"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Run Comparison ({selectedIds.length})
              </button>
            )}
            {running && activeModelName && (
              <span className="inline-flex items-center gap-2 text-xs text-[#9FB3FF]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {statusMessage}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Results grid */}
      <section className="mt-8">
        <h2 className="font-display text-sm font-semibold text-[#D6DAE4]">
          Comparison Results
        </h2>
        {results.length === 0 ? (
          <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#262A35] bg-[#14161B] px-6 py-12 text-center">
            <FlaskConical className="h-6 w-6 text-[#6F8DF9]" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#DCE0EA]">No model runs executed yet</p>
            <p className="mt-1 max-w-md text-xs text-[#858D9F]">
              Model Lab only displays real local inference outputs. Select an image and one or more installed models above to measure actual output quality and timing.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid gap-5 md:grid-cols-2">
            {results.map((item) => {
              const isFav = favoriteModelId === item.modelId;
              return (
                <article
                  key={item.modelId}
                  className="flex flex-col overflow-hidden rounded-lg border border-[#23262F] bg-[#14161B]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#20232D] px-4 py-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[#F1F3F8]">
                        {item.modelName}
                      </h3>
                      {item.result && (
                        <p className="font-mono text-[11px] text-[#8E95A5]">
                          {item.result.providerUsed.toUpperCase()} · {formatDimensions(item.result.width, item.result.height)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.modelId)}
                      aria-pressed={isFav}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        isFav
                          ? 'border-amber-400/40 bg-amber-500/12 text-amber-300'
                          : 'border-[#2E3342] text-[#989FAE] hover:text-[#F1F3F8]'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
                      {isFav ? 'Favorite' : 'Set Favorite'}
                    </button>
                  </div>

                  {item.error ? (
                    <div className="p-4 text-xs text-red-300">{item.error}</div>
                  ) : item.result ? (
                    <>
                      <div className="flex h-64 items-center justify-center bg-[#090A0D] p-2">
                        <img
                          src={item.result.objectUrl}
                          alt={`Output from ${item.modelName}`}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <dl className="grid grid-cols-3 gap-2 border-t border-[#20232D] px-4 py-3 text-[11px]">
                        <div>
                          <dt className="text-[#7E8596]">Model Load</dt>
                          <dd className="mt-0.5 font-mono tabular-nums text-[#D8DCE6]">
                            {formatDuration(item.result.modelLoadMs)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7E8596]">Inference</dt>
                          <dd className="mt-0.5 font-mono tabular-nums text-[#D8DCE6]">
                            {formatDuration(item.result.inferenceMs)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7E8596]">Total</dt>
                          <dd className="mt-0.5 font-mono tabular-nums text-[#8CA4FF]">
                            {formatDuration(item.result.durationMs)}
                          </dd>
                        </div>
                      </dl>
                    </>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
