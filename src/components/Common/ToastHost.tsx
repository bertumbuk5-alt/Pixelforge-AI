import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../../hooks/useToasts';

interface ToastHostProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-12 left-1/2 z-50 flex w-[min(380px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning'
            ? AlertTriangle
            : toast.tone === 'error'
            ? XCircle
            : Info;
        const iconColor =
          toast.tone === 'success'
            ? 'text-emerald-400'
            : toast.tone === 'warning'
            ? 'text-amber-400'
            : toast.tone === 'error'
            ? 'text-red-400'
            : 'text-[#7F9BFA]';
        const borderColor =
          toast.tone === 'error'
            ? 'border-red-500/35'
            : toast.tone === 'warning'
            ? 'border-amber-500/35'
            : toast.tone === 'success'
            ? 'border-emerald-500/30'
            : 'border-[#2D3242]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-[#151821]/96 px-3.5 py-2.5 text-xs text-[#E4E7F0] shadow-xl backdrop-blur-sm ${borderColor} ${
              toast.exiting ? 'pf-toast-exit' : 'pf-toast-enter'
            }`}
          >
            <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${iconColor}`} aria-hidden="true" />
            <span className="flex-1 leading-relaxed">{toast.message}</span>
            <button
              type="button"
              data-sound="none"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-[#7F8698] hover:bg-white/5 hover:text-[#E6E8EE]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
