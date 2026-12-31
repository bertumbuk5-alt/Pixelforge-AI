import { useCallback, useEffect, useState } from 'react';
import { Database, HardDrive, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import type { CacheBucketInfo, StorageEstimateInfo } from '../../types/app';
import type { StoredModelMeta } from '../../hooks/useModels';
import { modelCache } from '../../storage/ModelCache';
import { formatBytes } from '../../utils/formatters';

interface StorageManagerViewProps {
  storedModels: StoredModelMeta[];
  storageEstimate: StorageEstimateInfo;
  isPersisted: boolean;
  onRefresh: () => void;
  onDeleteModel: (modelId: string) => Promise<void> | void;
  onClearHistory: () => Promise<void> | void;
  onClearRetainedResults: () => Promise<void> | void;
  onClearBenchmarks: () => Promise<void> | void;
  onRequestPersistence: () => Promise<boolean> | void;
  onNotify: (msg: string, tone: 'info' | 'success' | 'warning' | 'error') => void;
}

export function StorageManagerView({
  storedModels,
  storageEstimate,
  isPersisted,
  onRefresh,
  onDeleteModel,
  onClearHistory,
  onClearRetainedResults,
  onClearBenchmarks,
  onRequestPersistence,
  onNotify,
}: StorageManagerViewProps) {
  const [buckets, setBuckets] = useState<CacheBucketInfo[]>([]);
  const [loadingBuckets, setLoadingBuckets] = useState(false);

  const loadBuckets = useCallback(async () => {
    setLoadingBuckets(true);
    const list = await modelCache.getCacheBuckets();
    setBuckets(list);
    setLoadingBuckets(false);
  }, []);

  useEffect(() => {
    void loadBuckets();
  }, [loadBuckets]);

  const quotaPct =
    storageEstimate.supported && storageEstimate.quotaBytes > 0
      ? Math.min(100, (storageEstimate.usageBytes / storageEstimate.quotaBytes) * 100)
      : 0;

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            Storage Manager
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            Inspect and manage local IndexedDB models, cached runtime assets, processing history, benchmarks, and optional retained output images.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onRefresh();
            void loadBuckets();
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#323747] bg-[#191C24] px-3.5 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#232834] whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Usage
        </button>
      </div>

      {/* Quota & Persistence */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F3F8]">
              <HardDrive className="h-4 w-4 text-[#7F9BFA]" aria-hidden="true" />
              <span>Browser Storage Quota Estimate</span>
            </div>
            <p className="font-mono text-xs tabular-nums text-[#AEB5C4]">
              {storageEstimate.supported && storageEstimate.quotaBytes > 0
                ? `${formatBytes(storageEstimate.usageBytes)} used of ${formatBytes(storageEstimate.quotaBytes)} (${quotaPct.toFixed(1)}%)`
                : 'Quota estimate unavailable in this browser'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#9DA4B3]">
              {isPersisted ? 'Persistent storage granted' : 'Best-effort storage'}
            </span>
            {!isPersisted && (
              <button
                type="button"
                onClick={async () => {
                  await onRequestPersistence();
                  onRefresh();
                }}
                className="rounded-md bg-[#4F6EF7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#607DF9] whitespace-nowrap shrink-0"
              >
                Request Persistent Storage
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

        <div className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-[#858D9F]">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300/80" aria-hidden="true" />
          <span>
            Even when persistent storage is granted, browser storage is never permanently guaranteed — clearing site data, private browsing sessions, or extreme OS disk pressure can still remove local files.
          </span>
        </div>
      </section>

      {/* Breakdown Metrics */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[#23262F] bg-[#14161B] p-4">
          <div className="text-xs text-[#8E95A5]">Installed Models</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F1F3F8]">
            {storedModels.length}
          </div>
          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#8E95A5]">
            {formatBytes(storageEstimate.modelsBytes)}
          </div>
        </div>
        <div className="rounded-lg border border-[#23262F] bg-[#14161B] p-4">
          <div className="text-xs text-[#8E95A5]">History Entries</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F1F3F8]">
            {storageEstimate.historyCount}
          </div>
          <button
            type="button"
            disabled={storageEstimate.historyCount === 0}
            onClick={async () => {
              await onClearHistory();
              onRefresh();
              onNotify('Cleared processing history (models preserved).', 'info');
            }}
            className="mt-1.5 text-[11px] font-medium text-[#7E98F9] hover:text-[#A3B6FC] disabled:opacity-40"
          >
            Clear history
          </button>
        </div>
        <div className="rounded-lg border border-[#23262F] bg-[#14161B] p-4">
          <div className="text-xs text-[#8E95A5]">Retained Results</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F1F3F8]">
            {storageEstimate.retainedResultsCount}
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[11px]">
            <span className="font-mono tabular-nums text-[#8E95A5]">
              {formatBytes(storageEstimate.retainedResultsBytes)}
            </span>
            <button
              type="button"
              disabled={storageEstimate.retainedResultsCount === 0}
              onClick={async () => {
                await onClearRetainedResults();
                onRefresh();
                onNotify('Cleared retained result blobs.', 'info');
              }}
              className="font-medium text-[#7E98F9] hover:text-[#A3B6FC] disabled:opacity-40"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="rounded-lg border border-[#23262F] bg-[#14161B] p-4">
          <div className="text-xs text-[#8E95A5]">Benchmark Runs</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F1F3F8]">
            {storageEstimate.benchmarksCount}
          </div>
          <button
            type="button"
            disabled={storageEstimate.benchmarksCount === 0}
            onClick={async () => {
              await onClearBenchmarks();
              onRefresh();
              onNotify('Cleared local benchmark records.', 'info');
            }}
            className="mt-1.5 text-[11px] font-medium text-[#7E98F9] hover:text-[#A3B6FC] disabled:opacity-40"
          >
            Clear benchmarks
          </button>
        </div>
      </section>

      {/* Installed Models list */}
      <section className="mt-8">
        <h2 className="font-display text-sm font-semibold text-[#D6DAE4]">
          Stored Models (IndexedDB)
        </h2>
        {storedModels.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-[#262A35] bg-[#14161B] p-6 text-xs text-[#858D9F]">
            No AI models are currently stored on this device.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#20232D] rounded-lg border border-[#23262F] bg-[#14161B]">
            {storedModels.map((m) => (
              <div key={m.modelId} className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-medium text-[#F1F3F8]">{m.displayName}</div>
                  <div className="mt-0.5 font-mono tabular-nums text-[#8E95A5]">
                    {formatBytes(m.sizeBytes)} · {m.checksumVerified ? 'SHA-256 verified' : 'Custom/unverified hash'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteModel(m.modelId);
                    onRefresh();
                    onNotify(`Deleted ${m.displayName}.`, 'info');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#303543] bg-[#191C24] px-3 py-1.5 text-xs text-[#D6ABB1] hover:border-red-500/40 hover:text-red-200 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cache API buckets */}
      <section className="mt-8">
        <h2 className="font-display text-sm font-semibold text-[#D6DAE4]">
          Cached Application Assets (Cache API)
        </h2>
        {loadingBuckets ? (
          <p className="mt-3 text-xs text-[#8E95A5]">Inspecting Cache API buckets…</p>
        ) : buckets.length === 0 ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-[#262A35] bg-[#14161B] p-6 text-xs text-[#858D9F]">
            <Database className="h-4 w-4 text-[#6F8DF9]" aria-hidden="true" />
            No Cache API buckets found yet. In production PWA mode, app shell and ONNX WASM runtime assets appear here after caching.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#20232D] rounded-lg border border-[#23262F] bg-[#14161B]">
            {buckets.map((bucket) => (
              <div key={bucket.name} className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-mono text-[#E6E8EE]">{bucket.name}</div>
                  <div className="mt-0.5 text-[#8E95A5]">
                    {bucket.entryCount} cached entr{bucket.entryCount === 1 ? 'y' : 'ies'} (exact byte size not exposed by Cache API)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await modelCache.clearCacheBucket(bucket.name);
                    if (ok) {
                      onNotify(`Cleared cache "${bucket.name}".`, 'info');
                      await loadBuckets();
                      onRefresh();
                    }
                  }}
                  className="rounded-md border border-[#303543] bg-[#191C24] px-3 py-1.5 text-xs text-[#D6ABB1] hover:border-red-500/40 hover:text-red-200 whitespace-nowrap shrink-0"
                >
                  Clear Cache
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
