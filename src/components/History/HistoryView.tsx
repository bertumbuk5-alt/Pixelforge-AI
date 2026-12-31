import { Download, History, Trash2 } from 'lucide-react';
import type { HistoryRecord } from '../../types/app';
import {
  buildEnhancedFilename,
  formatBytes,
  formatDimensions,
  formatDuration,
} from '../../utils/formatters';

interface HistoryViewProps {
  records: HistoryRecord[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onGetRetainedBlob: (historyId: string) => Promise<Blob | null>;
  onNotify: (msg: string, tone: 'info' | 'success' | 'warning' | 'error') => void;
}

export function HistoryView({
  records,
  onDelete,
  onClearAll,
  onGetRetainedBlob,
  onNotify,
}: HistoryViewProps) {
  const handleDownloadRetained = async (rec: HistoryRecord) => {
    const blob = await onGetRetainedBlob(rec.id);
    if (!blob) {
      onNotify('Result file is no longer retained locally.', 'warning');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildEnhancedFilename(rec.fileName, rec.scaleFactor, blob.type || 'image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('Downloaded retained output locally.', 'success');
  };

  return (
    <main className="pf-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            Processing History
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#989FAE]">
            Local record of completed enhancements stored in IndexedDB. Clearing history does not delete downloaded AI models or cached runtime assets.
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#303543] bg-[#191C24] px-3.5 py-2 text-xs font-medium text-[#D6ABB1] hover:border-red-500/40 hover:bg-[#23171A] hover:text-red-200 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear History
          </button>
        )}
      </div>

      <section className="mt-6">
        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#262A35] bg-[#14161B] px-6 py-14 text-center">
            <History className="h-6 w-6 text-[#6F8DF9]" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#DCE0EA]">No processing history yet</p>
            <p className="mt-1 max-w-md text-xs text-[#858D9F]">
              Completed enhancements from Workspace, Model Lab, and Processing Queue are logged locally on this device.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#23262F] bg-[#14161B]">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-[#20232D] text-[11px] uppercase tracking-[0.05em] text-[#7E8596]">
                <tr>
                  <th className="px-4 py-3 font-medium">File</th>
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-4 py-3 font-medium">Output</th>
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Result</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D202A]">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#171A22]">
                    <td className="px-4 py-3 font-medium text-[#E6E8EE] max-w-[180px] truncate" title={rec.fileName}>
                      {rec.fileName}
                    </td>
                    <td className="px-4 py-3 text-[#AEB5C4]">{rec.modelName}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#C9CEDB]">
                      {formatDimensions(rec.outputWidth, rec.outputHeight)} ({rec.scaleFactor}×)
                    </td>
                    <td className="px-4 py-3 font-mono text-[#8CA4FF]">
                      {rec.executionProvider.toUpperCase()}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#C9CEDB]">
                      {formatDuration(rec.durationMs)}
                    </td>
                    <td className="px-4 py-3 text-[#8E95A5] whitespace-nowrap">
                      {new Date(rec.completedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-[#9DA4B3]">
                      {rec.resultRetained ? (
                        <span className="text-emerald-400">
                          Retained ({formatBytes(rec.resultBytes)})
                        </span>
                      ) : (
                        <span>Not retained</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {rec.resultRetained && (
                          <button
                            type="button"
                            onClick={() => void handleDownloadRetained(rec)}
                            aria-label={`Download retained output for ${rec.fileName}`}
                            className="rounded border border-[#2E3342] p-1.5 text-[#9FB3FF] hover:bg-[#1F2536]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(rec.id)}
                          aria-label={`Delete history entry for ${rec.fileName}`}
                          className="rounded border border-[#2E3342] p-1.5 text-[#8E95A5] hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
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
