import { useState } from 'react';
import { Download, Menu, Upload } from 'lucide-react';
import type { NavTab } from '../../types/app';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useLanguage } from '../../i18n/LanguageContext';

interface AppHeaderProps {
  activeTab: NavTab;
  hasEnhancedImage: boolean;
  onQuickOpenImage: () => void;
  onQuickExport: () => void;
  onOpenMobileMenu: () => void;
}

export function AppHeader({
  activeTab,
  hasEnhancedImage,
  onQuickOpenImage,
  onQuickExport,
  onOpenMobileMenu,
}: AppHeaderProps) {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const renderPrimaryAction = () => {
    if (isInstallable && !isInstalled) {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t.header.installApp}
        </button>
      );
    }

    if (isIOS && !isInstalled && activeTab === 'settings') {
      return (
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t.header.installIOS}
        </button>
      );
    }

    if (hasEnhancedImage && activeTab === 'workspace') {
      return (
        <button
          type="button"
          onClick={onQuickExport}
          className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t.header.exportImage}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={onQuickOpenImage}
        className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#607DF9] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7]"
      >
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        {t.header.openImage}
      </button>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#23262F] bg-[#101116]/95 px-4 backdrop-blur-sm md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t.openMenu}
            className="rounded p-1.5 text-[#AEB5C4] transition-colors hover:bg-white/6 hover:text-white md:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="font-display text-[14px] font-bold tracking-[0.04em] text-[#F1F3F8] md:hidden whitespace-nowrap shrink-0">
            PIXELFORGE AI
          </span>
          <span className="hidden md:inline font-display text-[15px] font-semibold text-[#F1F3F8] whitespace-nowrap shrink-0">
            {t.nav[activeTab]}
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {!isOnline && (
            <span className="hidden sm:inline text-xs font-medium text-amber-300/90 whitespace-nowrap shrink-0">
              {t.header.offlineMode}
            </span>
          )}
          {renderPrimaryAction()}
        </div>
      </header>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="pf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="pf-modal-card w-full max-w-sm rounded-xl border border-[#2A2E39] bg-[#151820] p-6">
            <h2 id="ios-install-title" className="font-display text-base font-semibold text-[#F1F3F8]">
              Install on iPhone or iPad
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#9DA4B3]">
              1. Tap the <strong className="text-[#E6E8EE]">Share</strong> button in Safari&apos;s toolbar.
              <br />
              2. Scroll down and tap <strong className="text-[#E6E8EE]">Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-md bg-[#252936] py-2.5 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#313647]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
