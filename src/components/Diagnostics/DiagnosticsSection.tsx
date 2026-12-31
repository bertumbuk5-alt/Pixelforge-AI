import { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Play, XCircle } from 'lucide-react';
import type { DiagnosticCheckResult, HardwareInfo } from '../../types/app';
import { dbStorage } from '../../storage/IndexedDBStorage';
import { modelCache } from '../../storage/ModelCache';
import { computeSha256Hex } from '../../utils/sha256';
import { isSupportedImageFile } from '../../utils/imageValidation';
import { buildTilePlan } from '../../utils/tileMath';

interface DiagnosticsSectionProps {
  hardware: HardwareInfo | null;
  storedModelCount: number;
}

export function DiagnosticsSection({ hardware, storedModelCount }: DiagnosticsSectionProps) {
  const [results, setResults] = useState<DiagnosticCheckResult[]>([]);
  const [running, setRunning] = useState(false);

  const runDiagnostics = async () => {
    setRunning(true);
    const items: DiagnosticCheckResult[] = [];

    const push = (item: DiagnosticCheckResult) => {
      items.push(item);
      setResults([...items]);
    };

    // 1. WebGPU availability
    const t0 = performance.now();
    if (hardware?.webGpuAvailable) {
      push({
        id: 'webgpu',
        label: 'WebGPU Hardware Adapter',
        status: 'pass',
        summary: hardware.webGpuAdapterName || 'Adapter acquired',
        detail: hardware.webGpuLimits?.maxTextureDimension2D
          ? `Max texture: ${hardware.webGpuLimits.maxTextureDimension2D}px`
          : undefined,
        durationMs: performance.now() - t0,
      });
    } else {
      push({
        id: 'webgpu',
        label: 'WebGPU Hardware Adapter',
        status: 'warn',
        summary: 'Unavailable — WASM CPU fallback will be used',
        detail: 'Not all desktop or mobile browsers expose WebGPU.',
        durationMs: performance.now() - t0,
      });
    }

    // 2. WebAssembly & SIMD
    const t1 = performance.now();
    push({
      id: 'wasm',
      label: 'WebAssembly Runtime & SIMD',
      status: hardware?.wasmAvailable
        ? hardware.wasmSimdSupported
          ? 'pass'
          : 'warn'
        : 'fail',
      summary: !hardware?.wasmAvailable
        ? 'WebAssembly not available'
        : hardware.wasmSimdSupported
        ? `Available with SIMD${hardware.wasmThreadsSupported ? ' and Threads' : ' (single-threaded)'}`
        : 'Available without SIMD (slower inference)',
      detail: `crossOriginIsolated=${String(hardware?.crossOriginIsolated ?? false)}`,
      durationMs: performance.now() - t1,
    });

    // 3. ORT local WASM binary reachability
    const t2 = performance.now();
    try {
      const resp = await fetch('/ort/ort-wasm-simd-threaded.wasm', { method: 'HEAD' });
      push({
        id: 'ort-assets',
        label: 'Local ONNX Runtime WebAssembly Binaries',
        status: resp.ok ? 'pass' : 'fail',
        summary: resp.ok ? 'Bundled /ort/ runtime assets reachable' : `HTTP ${resp.status}`,
        durationMs: performance.now() - t2,
      });
    } catch (err) {
      push({
        id: 'ort-assets',
        label: 'Local ONNX Runtime WebAssembly Binaries',
        status: 'warn',
        summary: 'Could not verify WASM asset via HEAD request',
        detail: err instanceof Error ? err.message : String(err),
        durationMs: performance.now() - t2,
      });
    }

    // 4. Web Crypto SHA-256 verification
    const t3 = performance.now();
    try {
      const hash = await computeSha256Hex(new TextEncoder().encode('pixelforge'));
      const expected = '057b897dbc1d878a8bcd25d5a74e1722527a31e8dd7c75af5c8f7e4aedad3f37';
      const match = hash === expected;
      push({
        id: 'crypto',
        label: 'Web Crypto SHA-256 Integrity Check',
        status: match ? 'pass' : 'fail',
        summary: match
          ? 'SubtleCrypto SHA-256 verified against known test vector'
          : 'SubtleCrypto returned an unexpected digest',
        detail: `Test digest: ${hash.slice(0, 16)}…`,
        durationMs: performance.now() - t3,
      });
    } catch (err) {
      push({
        id: 'crypto',
        label: 'Web Crypto SHA-256 Integrity Check',
        status: 'fail',
        summary: 'Unavailable',
        detail: err instanceof Error ? err.message : String(err),
        durationMs: performance.now() - t3,
      });
    }

    // 5. IndexedDB persistence
    const t4 = performance.now();
    const idbOk = await dbStorage.isAvailable();
    push({
      id: 'indexeddb',
      label: 'IndexedDB Model Persistence',
      status: idbOk ? 'pass' : 'fail',
      summary: idbOk
        ? `Available (${storedModelCount} model${storedModelCount === 1 ? '' : 's'} stored)`
        : 'Blocked or unavailable in this context',
      durationMs: performance.now() - t4,
    });

    // 6. Cache API & Service Worker
    const t5 = performance.now();
    const cacheSupported = typeof caches !== 'undefined';
    const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
    let swState = 'Not registered';
    if (swSupported) {
      const reg = await navigator.serviceWorker.getRegistration();
      swState = reg ? (reg.active ? 'Active' : 'Installing/Waiting') : 'Not registered yet (production build)';
    }
    const cacheNames = cacheSupported ? await modelCache.getCacheNames() : [];
    push({
      id: 'pwa-offline',
      label: 'Offline Cache & Service Worker',
      status: swSupported && cacheSupported ? 'pass' : 'warn',
      summary: `Service Worker: ${swState}`,
      detail: `Cache API: ${cacheSupported ? `${cacheNames.length} cache bucket(s)` : 'Unavailable'}`,
      durationMs: performance.now() - t5,
    });

    // 7. OffscreenCanvas & Canvas 2D
    const t6 = performance.now();
    const hasOffscreen = typeof OffscreenCanvas !== 'undefined';
    push({
      id: 'canvas',
      label: 'Canvas & OffscreenCanvas API',
      status: hasOffscreen ? 'pass' : 'warn',
      summary: hasOffscreen
        ? 'OffscreenCanvas and Canvas 2D supported'
        : 'Canvas 2D only (OffscreenCanvas unavailable)',
      durationMs: performance.now() - t6,
    });

    // 8. Tile planner & invalid image guard sanity check
    const t7 = performance.now();
    const plan = buildTilePlan(640, 480, 192, 16);
    const badFileRejected = !isSupportedImageFile({ name: 'bad.svg', type: 'image/svg+xml' });
    push({
      id: 'pipeline-guards',
      label: 'Tiling Planner & Format Validation',
      status: plan.tiles.length > 0 && badFileRejected ? 'pass' : 'fail',
      summary: `640×480 @ 192px → ${plan.tiles.length} overlapping tiles (${plan.rows}×${plan.cols})`,
      detail: `Invalid format rejection: ${badFileRejected ? 'Verified' : 'Failed'}`,
      durationMs: performance.now() - t7,
    });

    // 9. Model readiness
    push({
      id: 'model-ready',
      label: 'Local AI Model Readiness',
      status: storedModelCount > 0 ? 'pass' : 'warn',
      summary:
        storedModelCount > 0
          ? `${storedModelCount} model(s) ready for offline inference`
          : 'No model downloaded or imported yet',
      detail:
        storedModelCount === 0
          ? 'Download a verified Real-ESRGAN ONNX model or import a local .onnx file in AI Models.'
          : undefined,
    });

    await dbStorage.saveDiagnosticRun(items);
    setRunning(false);
  };

  return (
    <section className="mt-8 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#F1F3F8]">
            <Activity className="h-4 w-4 text-[#7F9BFA]" aria-hidden="true" />
            Browser Compatibility Diagnostics
          </h2>
          <p className="mt-1 text-xs text-[#989FAE]">
            Runs live checks against your actual browser runtime, local storage, WASM assets, and offline capabilities.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={() => void runDiagnostics()}
          className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] disabled:opacity-55 whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          {running ? 'Running Checks…' : 'Run Diagnostics'}
        </button>
      </div>

      {results.length === 0 ? (
        <div className="mt-5 rounded-md border border-dashed border-[#2A2E39] bg-[#111318] px-4 py-6 text-center text-xs text-[#838A9B]">
          No diagnostic run yet. Click <strong className="text-[#D4D8E3]">Run Diagnostics</strong> to inspect this device.
        </div>
      ) : (
        <div className="mt-5 divide-y divide-[#20232D] border-t border-[#20232D]">
          {results.map((item) => {
            const Icon =
              item.status === 'pass'
                ? CheckCircle2
                : item.status === 'warn'
                ? AlertTriangle
                : XCircle;
            const iconClass =
              item.status === 'pass'
                ? 'text-emerald-400'
                : item.status === 'warn'
                ? 'text-amber-400'
                : 'text-red-400';

            return (
              <div
                key={item.id}
                className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} aria-hidden="true" />
                  <div>
                    <div className="text-xs font-medium text-[#E6E8EE]">{item.label}</div>
                    <div className="mt-0.5 text-xs text-[#9DA4B3]">{item.summary}</div>
                    {item.detail && (
                      <div className="mt-0.5 font-mono text-[11px] text-[#7A8194]">{item.detail}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-6 text-[11px] font-mono tabular-nums text-[#7C8496] sm:pl-0 shrink-0">
                  <span className={iconClass}>{item.status.toUpperCase()}</span>
                  {item.durationMs !== undefined && (
                    <span>{item.durationMs.toFixed(1)} ms</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
