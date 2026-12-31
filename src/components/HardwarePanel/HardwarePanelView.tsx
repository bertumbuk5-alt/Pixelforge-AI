import { useState } from 'react';
import { AlertTriangle, Cpu, Gauge, Loader2, Play, RefreshCw } from 'lucide-react';
import type {
  ActualExecutionProvider,
  AppSettings,
  BenchmarkRecord,
  ExecutionMode,
  HardwareInfo,
  ProcessingProgress,
} from '../../types/app';
import { aiEngine, type LoadedModelInfo } from '../../engine/AIEngine';
import { dbStorage } from '../../storage/IndexedDBStorage';
import type { StoredModelMeta } from '../../hooks/useModels';
import { DiagnosticsSection } from '../Diagnostics/DiagnosticsSection';
import { formatBytes, formatDuration } from '../../utils/formatters';
import { computeDeviceProfile } from '../../utils/deviceProfile';

interface HardwarePanelViewProps {
  hardware: HardwareInfo | null;
  detecting: boolean;
  onRefresh: () => void;
  actualProvider: ActualExecutionProvider;
  loadedModel: LoadedModelInfo | null;
  progress: ProcessingProgress;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  storedModels: StoredModelMeta[];
  benchmarks: BenchmarkRecord[];
  onGoToBenchmark: () => void;
}

export function HardwarePanelView({
  hardware,
  detecting,
  onRefresh,
  actualProvider,
  loadedModel,
  progress,
  settings,
  onUpdateSettings,
  storedModels,
  benchmarks,
  onGoToBenchmark,
}: HardwarePanelViewProps) {
  const [diagModelId, setDiagModelId] = useState(storedModels[0]?.modelId ?? '');
  const [testingModel, setTestingModel] = useState(false);
  const [modelTestResult, setModelTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const profile = computeDeviceProfile(hardware, benchmarks);
  const effectiveDiagModelId =
    storedModels.some((m) => m.modelId === diagModelId)
      ? diagModelId
      : storedModels[0]?.modelId ?? '';

  const runModelInitTest = async () => {
    if (!effectiveDiagModelId || testingModel) return;
    setTestingModel(true);
    setModelTestResult(null);
    try {
      const rec = await dbStorage.getModel(effectiveDiagModelId);
      if (!rec) throw new Error('Model not found in IndexedDB.');
      const info = await aiEngine.loadModel(rec, settings.executionMode);
      setModelTestResult({
        ok: true,
        message: `Initialized "${info.displayName}" on ${info.actualProvider.toUpperCase()} in ${formatDuration(info.loadDurationMs)}${
          info.fellBackToWasm && info.fallbackReason ? ` (Fallback: ${info.fallbackReason})` : '.'
        }`,
      });
    } catch (err) {
      setModelTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Model initialization failed.',
      });
    } finally {
      setTestingModel(false);
    }
  };

  const providerDisplay =
    actualProvider === 'webgpu'
      ? 'WebGPU (GPU)'
      : actualProvider === 'wasm'
      ? 'WebAssembly (CPU)'
      : 'Not initialized (load a model to initialize)';

  const rows: Array<{ label: string; value: string; mono?: boolean }> = hardware
    ? [
        {
          label: 'WebGPU Availability',
          value: hardware.webGpuAvailable ? 'Available' : 'Unavailable',
        },
        {
          label: 'GPU Adapter',
          value: hardware.webGpuAdapterName ?? 'Not exposed or unavailable',
        },
        {
          label: 'GPU Vendor / Architecture',
          value:
            [hardware.webGpuVendor, hardware.webGpuArchitecture].filter(Boolean).join(' · ') ||
            'Unknown',
        },
        {
          label: 'Active Execution Provider',
          value: providerDisplay,
          mono: true,
        },
        {
          label: 'WebAssembly (WASM)',
          value: hardware.wasmAvailable
            ? `${hardware.wasmSimdSupported ? 'SIMD enabled' : 'No SIMD'} · ${
                hardware.wasmThreadsSupported ? 'Threads enabled' : 'Single-threaded'
              }`
            : 'Unavailable',
        },
        {
          label: 'Browser',
          value: hardware.browserName,
        },
        {
          label: 'Platform',
          value: `${hardware.platform}${hardware.isMobile ? ' (Mobile)' : ' (Desktop)'}`,
        },
        {
          label: 'CPU Logical Cores',
          value:
            hardware.hardwareConcurrency !== null
              ? `${hardware.hardwareConcurrency} cores`
              : 'Not reported',
          mono: true,
        },
        {
          label: 'Device Memory Estimate',
          value:
            hardware.deviceMemoryGB !== null
              ? `~${hardware.deviceMemoryGB} GB (browser-capped estimate)`
              : 'Not reported by browser',
          mono: true,
        },
        {
          label: 'Recommended Tile Size',
          value: `${hardware.recommendedTileSize} × ${hardware.recommendedTileSize} px`,
          mono: true,
        },
        {
          label: 'Model Loading Status',
          value: loadedModel ? `Loaded — ${loadedModel.displayName}` : 'No model loaded',
        },
        {
          label: 'Current Processing Status',
          value: progress.message,
        },
      ]
    : [];

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            Hardware &amp; Performance
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            Real-time detection of your browser&apos;s GPU, WebAssembly, memory, Smart Device Profile, and model initialization diagnostics.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={detecting}
          className="inline-flex items-center gap-2 rounded-md border border-[#323747] bg-[#1A1D26] px-3.5 py-2 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#242836] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${detecting ? 'animate-spin' : ''}`} aria-hidden="true" />
          Re-detect Hardware
        </button>
      </div>

      {/* Smart Device Profile */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#8E95A5]">
              <Gauge className="h-3.5 w-3.5 text-[#7F9BFA]" aria-hidden="true" />
              <span>Smart Device Profile</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-xl font-semibold text-[#F1F3F8]">
                {profile.label}
              </h2>
              <span className="text-xs text-[#8E95A5] capitalize">
                Confidence: {profile.confidence} · {profile.benchmarkCount} benchmark{profile.benchmarkCount === 1 ? '' : 's'}
              </span>
            </div>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#A5ACBC]">
              {profile.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToBenchmark}
            className="rounded-md border border-[#323747] bg-[#1D202A] px-3.5 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#252A38] whitespace-nowrap shrink-0"
          >
            Open Benchmark
          </button>
        </div>

        <div className="mt-4 grid gap-4 border-t border-[#20232D] pt-4 md:grid-cols-2">
          <ul className="space-y-1.5 text-xs text-[#9AA1B1] list-disc pl-4">
            {profile.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-[#7E8596]">Recommended Mode</dt>
              <dd className="mt-0.5 font-mono text-[#E6E8EE] uppercase">
                {profile.recommendedExecutionMode}
              </dd>
            </div>
            <div>
              <dt className="text-[#7E8596]">Recommended Tile</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#E6E8EE]">
                {profile.recommendedTileSize} px
              </dd>
            </div>
            <div>
              <dt className="text-[#7E8596]">Max Safe Input</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#E6E8EE]">
                {profile.recommendedMaxMegapixels} MP
              </dd>
            </div>
            <div>
              <dt className="text-[#7E8596]">Fastest Observed</dt>
              <dd className="mt-0.5 font-mono text-[#8CA4FF]">
                {profile.fastestProviderObserved
                  ? profile.fastestProviderObserved.toUpperCase()
                  : 'Not benchmarked'}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Mobile warning */}
      {hardware?.isMobile && (
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-amber-500/30 bg-[#1B1712] p-4 text-xs leading-relaxed text-amber-200/95">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <div>
            <strong className="font-medium text-amber-200">Mobile device detected.</strong>{' '}
            WebGPU support varies across mobile browsers. Conservative tile sizes (128–160px) and lower resolution limits are recommended to prevent browser tab reloads. CPU (WASM) fallback is available if WebGPU fails.
          </div>
        </div>
      )}

      {/* Execution Mode Selector */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F3F8]">
          <Cpu className="h-4 w-4 text-[#7F9BFA]" aria-hidden="true" />
          <span>Execution Mode</span>
        </div>
        <p className="mt-1 text-xs text-[#989FAE]">
          The active execution provider is always reported honestly after loading a model. Switching modes applies the next time a model is loaded.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {([
            {
              mode: 'auto' as ExecutionMode,
              title: 'Auto (Recommended)',
              desc: 'Attempts WebGPU first when detected, verifies compatibility, and explicitly falls back to WASM if initialization fails.',
            },
            {
              mode: 'gpu' as ExecutionMode,
              title: 'GPU (WebGPU)',
              desc: 'Requests WebGPU acceleration directly and reports an error if unavailable or if a model operator is unsupported.',
            },
            {
              mode: 'cpu' as ExecutionMode,
              title: 'CPU (WebAssembly)',
              desc: 'Forces local CPU inference via ONNX Runtime WebAssembly. Slower than WebGPU but works across most browsers.',
            },
          ]).map((opt) => {
            const active = settings.executionMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onUpdateSettings({ executionMode: opt.mode })}
                className={`pf-interactive-surface rounded-lg border p-4 text-left ${
                  active
                    ? 'border-[#4F6EF7] bg-[#181E30]'
                    : 'border-[#252936] bg-[#111318] hover:border-[#343A4C]'
                }`}
              >
                <div className={`text-xs font-semibold ${active ? 'text-[#9CB3FF]' : 'text-[#E6E8EE]'}`}>
                  {opt.title}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9299A9]">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Capabilities Table */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B]">
        <div className="border-b border-[#20232D] px-6 py-4">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
            Detected Device Capabilities
          </h2>
          <p className="mt-1 text-xs text-[#8990A1]">
            Note: browser memory and core APIs are coarse estimates and never expose exact available GPU VRAM.
          </p>
        </div>

        <dl className="divide-y divide-[#1E212B]">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid gap-1 px-6 py-3 text-xs sm:grid-cols-[240px_1fr] sm:items-baseline sm:gap-4"
            >
              <dt className="text-[#888FA0]">{row.label}</dt>
              <dd className={`text-[#E6E8EE] ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                {row.value}
              </dd>
            </div>
          ))}
          {hardware?.webGpuLimits && (
            <div className="grid gap-1 px-6 py-3 text-xs sm:grid-cols-[240px_1fr] sm:items-baseline sm:gap-4">
              <dt className="text-[#888FA0]">Reported WebGPU Limits</dt>
              <dd className="font-mono tabular-nums text-[#C8CDD9]">
                Max Texture 2D: {hardware.webGpuLimits.maxTextureDimension2D ?? '—'} px
                {' · '}
                Max Buffer: {formatBytes(hardware.webGpuLimits.maxBufferSize)}
                {' · '}
                Max Storage Binding: {formatBytes(hardware.webGpuLimits.maxStorageBufferBindingSize)}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* Real Model Initialization Diagnostic Test */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
          Model Initialization Diagnostic
        </h2>
        <p className="mt-1 text-xs text-[#8E95A5]">
          Attempt to initialize a selected locally installed model against the active runtime mode ({settings.executionMode.toUpperCase()}) to confirm real operator compatibility.
        </p>

        {storedModels.length === 0 ? (
          <p className="mt-3 text-xs text-[#7F8798]">
            No models stored locally yet. Install a model in Model Marketplace to run initialization checks.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              aria-label="Select model for initialization diagnostic"
              value={effectiveDiagModelId}
              onChange={(e) => setDiagModelId(e.target.value)}
              className="flex-1 rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 text-xs text-[#E6E8EE]"
            >
              {storedModels.map((m) => (
                <option key={m.modelId} value={m.modelId}>
                  {m.displayName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={testingModel}
              onClick={() => void runModelInitTest()}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#4F6EF7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#607DF9] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {testingModel ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Testing Init…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Test Model Init
                </>
              )}
            </button>
          </div>
        )}

        {modelTestResult && (
          <p
            className={`mt-3 text-xs ${
              modelTestResult.ok ? 'text-emerald-300' : 'text-red-300'
            }`}
          >
            {modelTestResult.message}
          </p>
        )}
      </section>

      {/* Live Diagnostics */}
      <DiagnosticsSection hardware={hardware} storedModelCount={storedModels.length} />
    </main>
  );
}
