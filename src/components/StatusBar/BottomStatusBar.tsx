import { ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import type { ActualExecutionProvider, ProcessingProgress } from '../../types/app';
import type { LoadedModelInfo } from '../../engine/AIEngine';
import { formatDuration } from '../../utils/formatters';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useLanguage } from '../../i18n/LanguageContext';

interface BottomStatusBarProps {
  progress: ProcessingProgress;
  loadedModel: LoadedModelInfo | null;
  actualProvider: ActualExecutionProvider;
  isProcessing: boolean;
}

export function BottomStatusBar({
  progress,
  loadedModel,
  actualProvider,
  isProcessing,
}: BottomStatusBarProps) {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  const providerLabel =
    actualProvider === 'webgpu'
      ? 'WebGPU (GPU)'
      : actualProvider === 'wasm'
      ? 'WebAssembly (CPU)'
      : t.statusBar.notInitialized;

  const statusText = (() => {
    switch (progress.phase) {
      case 'idle':
        return t.statusBar.idle;
      case 'loading-model':
        return t.statusBar.loadingModel;
      case 'preprocessing':
        return t.statusBar.preparingImage;
      case 'processing-tiles':
        return progress.totalTiles > 0
          ? `Tile ${progress.currentTile}/${progress.totalTiles}`
          : t.statusBar.processing;
      case 'reassembling':
        return t.statusBar.blendingTiles;
      case 'postprocessing':
        return t.statusBar.encodingOutput;
      case 'completed':
        return t.statusBar.completed;
      case 'cancelled':
        return t.statusBar.cancelled;
      case 'error':
        return t.statusBar.error;
      default:
        return t.statusBar.idle;
    }
  })();

  return (
    <footer className="border-t border-[#23262F] bg-[#101116] px-4 py-2.5 text-xs text-[#989FAE] md:px-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-6">
        {/* Progress bar & current real status */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-[#222631] sm:w-40">
            <div
              className={`h-full transition-[width] duration-200 ${
                progress.phase === 'error'
                  ? 'bg-red-500'
                  : progress.phase === 'completed'
                  ? 'bg-emerald-500'
                  : `bg-gradient-to-r from-[#4F6EF7] to-[#7C6BF5] ${isProcessing ? 'pf-progress-active' : ''}`
              }`}
              style={{ width: `${isProcessing || progress.phase === 'completed' ? progress.percent : 0}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-[#D4D8E3] shrink-0">
            {isProcessing || progress.phase === 'completed' ? `${progress.percent}%` : '—'}
          </span>
          <span className="truncate text-[#B9BFCB]">{statusText}</span>
          {progress.estimatedRemainingMs !== null && isProcessing && (
            <span className="hidden sm:inline font-mono tabular-nums text-[#7C8496] shrink-0">
              ETA {formatDuration(progress.estimatedRemainingMs)}
            </span>
          )}
        </div>

        {/* Active model, execution provider, and local privacy indicator */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#8E95A5]">
          <span className="truncate max-w-[200px]">
            {t.statusBar.model}:{' '}
            <strong className="font-medium text-[#D4D8E3]">
              {loadedModel ? loadedModel.displayName : t.statusBar.noneLoaded}
            </strong>
          </span>
          <span aria-hidden="true" className="text-[#3A4050]">·</span>
          <span>
            {t.statusBar.provider}:{' '}
            <strong
              className={`font-medium font-mono ${
                actualProvider === 'webgpu'
                  ? 'text-[#7F9BFA]'
                  : actualProvider === 'wasm'
                  ? 'text-[#D4D8E3]'
                  : 'text-[#7E8596]'
              }`}
            >
              {providerLabel}
            </strong>
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#3A4050]">·</span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[#9DA5B5]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#6F8DF9]" aria-hidden="true" />
            {t.statusBar.localOnly}
          </span>
          <span aria-hidden="true" className="hidden lg:inline text-[#3A4050]">·</span>
          <span className="hidden lg:inline-flex items-center gap-1 text-[#8E95A5]">
            {isOnline ? (
              <>
                <Wifi className="h-3 w-3" aria-hidden="true" />
                {t.statusBar.online}
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 text-amber-400" aria-hidden="true" />
                <span className="text-amber-300">{t.statusBar.offline}</span>
              </>
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}
