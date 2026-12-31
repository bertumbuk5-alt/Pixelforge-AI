import { useState } from 'react';
import { Gauge, Loader2, Play, Trash2 } from 'lucide-react';
import { aiEngine } from '../../engine/AIEngine';
import { dbStorage } from '../../storage/IndexedDBStorage';
import type {
  AppSettings,
  BenchmarkRecord,
  HardwareInfo,
  UpscaleTarget,
} from '../../types/app';
import type { ModelDefinition } from '../../models/modelTypes';
import type { StoredModelMeta } from '../../hooks/useModels';
import { formatDimensions, formatDuration } from '../../utils/formatters';

interface BenchmarkViewProps {
  benchmarks: BenchmarkRecord[];
  models: ModelDefinition[];
  storedModels: StoredModelMeta[];
  hardware: HardwareInfo | null;
  settings: AppSettings;
  onAddBenchmark: (record: BenchmarkRecord) => Promise<void>;
  onDeleteBenchmark: (id: string) => Promise<void>;
  onClearBenchmarks: () => Promise<void>;
  onGoToMarketplace: () => void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'warning' | 'error') => void;
}

/**
 * Generates a small deterministic raw canvas pattern strictly for local inference timing.
 * Clearly labeled as a timing test pattern — never used as a photo comparison or fake output.
 */
async function createTimingPatternBlob(size: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#1f2a44');
  grad.addColorStop(0.5, '#6b7aa1');
  grad.addColorStop(1, '#d8e1f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let i = 16; i < size; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode pattern'))), 'image/png');
  });
}

export function BenchmarkView({
  benchmarks,
  models,
  storedModels,
  hardware,
  settings,
  onAddBenchmark,
  onDeleteBenchmark,
  onClearBenchmarks,
  onGoToMarketplace,
  onNotify,
}: BenchmarkViewProps) {
  const [selectedModelId, setSelectedModelId] = useState(storedModels[0]?.modelId ?? '');
  const [patternSize, setPatternSize] = useState<128 | 256>(128);
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const storedSet = new Set(storedModels.map((m) => m.modelId));
  const installedDefs = models.filter((m) => storedSet.has(m.id));
  const effectiveModelId =
    installedDefs.some((m) => m.id === selectedModelId)
      ? selectedModelId
      : installedDefs[0]?.id ?? '';

  const runBenchmark = async () => {
    if (!effectiveModelId || running) return;
    setRunning(true);
    setStatusMsg('Preparing timing pattern…');
    try {
      const record = await dbStorage.getModel(effectiveModelId);
      if (!record) throw new Error('Model not found locally.');

      const patternBlob = await createTimingPatternBlob(patternSize);
      setStatusMsg(`Loading ${record.displayName} into ${settings.executionMode.toUpperCase()} runtime…`);
      const loadInfo = await aiEngine.loadModel(record, settings.executionMode);

      const scale: UpscaleTarget = record.nativeUpscaleFactor;
      const result = await aiEngine.enhanceImage({
        file: patternBlob,
        targetScale: scale,
        settings: { ...settings, autoUnloadAfterRun: false },
        onProgress: (p) => setStatusMsg(p.message),
      });

      const entry: BenchmarkRecord = {
        id: `bench_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        modelId: record.modelId,
        modelName: record.displayName,
        imageLabel: `Synthetic ${patternSize}×${patternSize} timing pattern`,
        inputWidth: patternSize,
        inputHeight: patternSize,
        outputWidth: result.width,
        outputHeight: result.height,
        scaleFactor: result.scaleFactor,
        tileSizeUsed: result.tileSizeUsed,
        tilesProcessed: result.tilesProcessed,
        executionModeRequested: settings.executionMode,
        executionProviderUsed: loadInfo.actualProvider,
        modelLoadMs: loadInfo.loadDurationMs,
        inferenceMs: result.inferenceMs,
        totalMs: loadInfo.loadDurationMs + result.durationMs,
        browserName: hardware?.browserName ?? 'Unknown',
        platform: hardware?.platform ?? 'Unknown',
        isMobile: hardware?.isMobile ?? false,
        hardwareConcurrency: hardware?.hardwareConcurrency ?? null,
        deviceMemoryGB: hardware?.deviceMemoryGB ?? null,
        webGpuAdapterName: hardware?.webGpuAdapterName ?? null,
        timestamp: Date.now(),
      };
      URL.revokeObjectURL(result.objectUrl);
      await onAddBenchmark(entry);
      onNotify(
        `Benchmark saved: ${(entry.inferenceMs / 1000).toFixed(2)}s inference on ${entry.executionProviderUsed.toUpperCase()}.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Benchmark failed.';
      onNotify(msg, 'error');
    } finally {
      setRunning(false);
      setStatusMsg('');
    }
  };

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            Benchmark
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            Measure real local model load time, inference time, and total duration on this exact device. Saved runs feed directly into your Smart Device Profile.
          </p>
        </div>
        {benchmarks.length > 0 && (
          <button
            type="button"
            onClick={() => void onClearBenchmarks()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#303543] bg-[#191C24] px-3.5 py-2 text-xs font-medium text-[#D6ABB1] hover:border-red-500/40 hover:text-red-200 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Benchmarks
          </button>
        )}
      </div>

      {/* Runner */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-5">
        {installedDefs.length === 0 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#9DA4B3]">
              No models are installed locally yet. Download a verified model or import a local <span className="font-mono">.onnx</span> file to run real timing measurements.
            </div>
            <button
              type="button"
              onClick={onGoToMarketplace}
              className="rounded-md bg-[#4F6EF7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#607DF9] whitespace-nowrap shrink-0"
            >
              Open Marketplace
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bench-model" className="block text-xs text-[#8E95A5]">
                  Installed model
                </label>
                <select
                  id="bench-model"
                  value={effectiveModelId}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE]"
                >
                  {installedDefs.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bench-size" className="block text-xs text-[#8E95A5]">
                  Timing input size (synthetic test pattern)
                </label>
                <select
                  id="bench-size"
                  value={patternSize}
                  onChange={(e) => setPatternSize(Number(e.target.value) as 128 | 256)}
                  className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE]"
                >
                  <option value={128}>128 × 128 px (Fast baseline)</option>
                  <option value={256}>256 × 256 px (Heavier tile load)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={running}
              onClick={() => void runBenchmark()}
              className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#607DF9] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {running ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Running…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Run Local Benchmark
                </>
              )}
            </button>
          </div>
        )}
        {statusMsg && <p className="mt-3 text-xs text-[#9FB3FF]">{statusMsg}</p>}
        <p className="mt-3 text-[11px] text-[#737B8E]">
          Timings reflect this browser, runtime mode ({settings.executionMode.toUpperCase()}), and thermal/background load at measurement time — never universal hardware scores.
        </p>
      </section>

      {/* Recorded Runs */}
      <section className="mt-6">
        <h2 className="font-display text-sm font-semibold text-[#D6DAE4]">
          Measured Runs on This Device
        </h2>
        {benchmarks.length === 0 ? (
          <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#262A35] bg-[#14161B] px-6 py-12 text-center">
            <Gauge className="h-6 w-6 text-[#6F8DF9]" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#DCE0EA]">No benchmarks recorded yet</p>
            <p className="mt-1 max-w-md text-xs text-[#858D9F]">
              PIXELFORGE AI never displays pre-populated or synthetic benchmark scores. Run a local benchmark with an installed model to record real timings.
            </p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-lg border border-[#23262F] bg-[#14161B]">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[#20232D] text-[11px] uppercase tracking-[0.05em] text-[#7E8596]">
                <tr>
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Input → Output</th>
                  <th className="px-4 py-3 font-medium">Load</th>
                  <th className="px-4 py-3 font-medium">Inference</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Recorded</th>
                  <th className="px-4 py-3 font-medium text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D202A]">
                {benchmarks.map((b) => (
                  <tr key={b.id} className="hover:bg-[#171A22]">
                    <td className="px-4 py-3 font-medium text-[#E6E8EE]">{b.modelName}</td>
                    <td className="px-4 py-3 font-mono text-[#8CA4FF]">
                      {b.executionProviderUsed.toUpperCase()}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#C9CEDB]">
                      {formatDimensions(b.inputWidth, b.inputHeight)} → {formatDimensions(b.outputWidth, b.outputHeight)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#AEB5C4]">
                      {formatDuration(b.modelLoadMs)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#E6E8EE]">
                      {formatDuration(b.inferenceMs)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#8CA4FF]">
                      {formatDuration(b.totalMs)}
                    </td>
                    <td className="px-4 py-3 text-[#8E95A5] whitespace-nowrap">
                      {new Date(b.timestamp).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteBenchmark(b.id)}
                        aria-label={`Delete benchmark for ${b.modelName}`}
                        className="rounded border border-[#2E3342] p-1.5 text-[#8E95A5] hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
