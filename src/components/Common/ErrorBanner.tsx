import { AlertTriangle, X, Cpu } from 'lucide-react';
import type { AppError } from '../../types/app';

interface ErrorBannerProps {
  error: AppError;
  onDismiss: () => void;
  onSwitchToWasm?: () => void;
}

export function ErrorBanner({ error, onDismiss, onSwitchToWasm }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-red-500/30 bg-[#1B1316] p-4 text-sm text-[#F2DADA] sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
        <div className="space-y-1">
          <div className="font-medium text-red-200">{error.title}</div>
          <p className="text-[13px] leading-relaxed text-[#C9A8AE]">{error.message}</p>
          {error.detail && (
            <p className="font-mono text-xs text-[#A58389] break-all">{error.detail}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 sm:pl-4">
        {error.offerWasmFallback && onSwitchToWasm && (
          <button
            type="button"
            onClick={onSwitchToWasm}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#2A2E3B] px-3 py-1.5 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#353A4A] whitespace-nowrap shrink-0"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            Switch to CPU (WASM)
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error message"
          className="rounded-md p-1.5 text-[#A58389] transition-colors hover:bg-white/5 hover:text-[#E6E8EE]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
