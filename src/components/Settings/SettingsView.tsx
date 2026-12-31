import { useState } from 'react';
import { Download, RotateCcw, ShieldCheck, Trash2, Volume2, VolumeX } from 'lucide-react';
import type {
  AnimationQuality,
  AppLanguage,
  AppSettings,
  ExportFormat,
  SoundTheme,
} from '../../types/app';
import { modelCache } from '../../storage/ModelCache';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { StudioToggle } from '../Common/StudioToggle';
import { SOUND_THEMES } from '../../services/soundLogic';
import { soundManager } from '../../services/SoundManager';
import {
  FILENAME_TEMPLATE_TOKENS,
  formatFilenameFromTemplate,
} from '../../utils/filenameTemplate';
import { useLanguage } from '../../i18n/LanguageContext';
import brandLockup from '../../assets/images/pixelforge_nythera_lockup_1798693288694.jpg';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  onClearAllModels: () => Promise<void>;
  storedModelCount: number;
  prefersReducedMotion: boolean;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const QUALITY_KEYS: Array<{
  id: AnimationQuality;
  labelKey: 'qualityPerformance' | 'qualityBalanced' | 'qualityFull';
  descKey: 'qualityPerformanceDesc' | 'qualityBalancedDesc' | 'qualityFullDesc';
}> = [
  { id: 'performance', labelKey: 'qualityPerformance', descKey: 'qualityPerformanceDesc' },
  { id: 'balanced', labelKey: 'qualityBalanced', descKey: 'qualityBalancedDesc' },
  { id: 'full', labelKey: 'qualityFull', descKey: 'qualityFullDesc' },
];

export function SettingsView({
  settings,
  onUpdateSettings,
  onResetSettings,
  onClearAllModels,
  storedModelCount,
  prefersReducedMotion,
  onNotify,
}: SettingsViewProps) {
  const { t, setLanguage } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [clearingModels, setClearingModels] = useState(false);

  const templatePreview = formatFilenameFromTemplate(settings.exportFilenameTemplate, {
    originalName: 'sunset_photo.png',
    modelName: 'Real-ESRGAN x4plus',
    scaleFactor: 4,
    mimeType: settings.defaultExportFormat,
    width: 3840,
    height: 2160,
  });

  const handleToggleQueueNotify = async (checked: boolean) => {
    if (!checked) {
      onUpdateSettings({ queueNotificationsEnabled: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      onNotify(t.queue.notifyUnsupported, 'warning');
      return;
    }
    if (Notification.permission === 'granted') {
      onUpdateSettings({ queueNotificationsEnabled: true });
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      onUpdateSettings({ queueNotificationsEnabled: perm === 'granted' });
      onNotify(perm === 'granted' ? t.queue.notifyGranted : t.queue.notifyDenied, perm === 'granted' ? 'success' : 'warning');
    } catch {
      onNotify(t.queue.notifyDenied, 'warning');
    }
  };

  const handleClearCaches = async () => {
    const count = await modelCache.clearRuntimeCaches();
    const msg =
      count > 0
        ? `Cleared ${count} cached runtime bucket(s).`
        : 'No PIXELFORGE runtime caches found to clear.';
    setCacheMessage(msg);
    onNotify(msg, 'info');
  };

  const handleClearModels = async () => {
    setClearingModels(true);
    try {
      await onClearAllModels();
      const msg = 'Removed all downloaded and imported models from IndexedDB.';
      setCacheMessage(msg);
      onNotify(msg, 'info');
    } finally {
      setClearingModels(false);
    }
  };

  const handlePreviewSound = () => {
    soundManager.playClick({ forcePreview: true });
  };

  return (
    <main className="pf-page-enter mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F8]">
            {t.settings.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#989FAE]">
            {t.settings.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onResetSettings}
          className="inline-flex items-center gap-2 rounded-md border border-[#323747] bg-[#1A1D26] px-3.5 py-2 text-xs font-medium text-[#D5D9E4] hover:bg-[#242836] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {t.settings.resetDefaults}
        </button>
      </div>

      {/* Language selector */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
              {t.settings.languageTitle}
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              {t.settings.languageDesc}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-[#1A1D25] p-1 shrink-0">
            {([
              { id: 'en', label: 'English' },
              { id: 'id', label: 'Bahasa Indonesia' },
            ] as Array<{ id: AppLanguage; label: string }>).map((lang) => {
              const active = settings.language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLanguage(lang.id)}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#4F6EF7] text-white'
                      : 'text-[#989FAE] hover:text-[#F1F3F8]'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Appearance & Interaction */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
            {t.settings.appearanceTitle}
          </h2>
          {prefersReducedMotion && (
            <span className="text-xs text-amber-300">
              System reduced motion active — nonessential motion suppressed
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#8E95A5]">
          {t.settings.appearanceDesc}
        </p>

        <div className="mt-5 space-y-5">
          <StudioToggle
            id="setting-ui-animations"
            label={t.settings.uiAnimations}
            description={t.settings.uiAnimationsDesc}
            checked={settings.animationsEnabled}
            onChange={(checked) => onUpdateSettings({ animationsEnabled: checked })}
          />

          <div>
            <span className="block text-xs font-medium text-[#E0E3EC]">{t.settings.animationQuality}</span>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
              {QUALITY_KEYS.map((opt) => {
                const active = settings.animationQuality === opt.id;
                const disabled = !settings.animationsEnabled || prefersReducedMotion;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ animationQuality: opt.id })}
                    className={`pf-interactive-surface rounded-md border p-3 text-left disabled:cursor-not-allowed disabled:opacity-45 ${
                      active
                        ? 'border-[#4F6EF7] bg-[#181E30]'
                        : 'border-[#262A36] bg-[#111318] hover:border-[#343A4C]'
                    }`}
                  >
                    <div className={`text-xs font-semibold ${active ? 'text-[#9DB3FF]' : 'text-[#E6E8EE]'}`}>
                      {t.settings[opt.labelKey]}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#8F96A6]">
                      {t.settings[opt.descKey]}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-[#20232D]" />

          <StudioToggle
            id="setting-interface-sounds"
            label={t.settings.interfaceSounds}
            description={t.settings.interfaceSoundsDesc}
            checked={settings.soundEnabled}
            onChange={(checked) => onUpdateSettings({ soundEnabled: checked })}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="setting-sound-theme" className="block text-xs text-[#9DA4B3]">
                {t.settings.soundTheme}
              </label>
              <select
                id="setting-sound-theme"
                value={settings.soundTheme}
                onChange={(e) => {
                  const next = e.target.value as SoundTheme;
                  onUpdateSettings({ soundTheme: next });
                  void soundManager.preload(next);
                }}
                className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] py-2 pl-3 pr-8 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
              >
                {SOUND_THEMES.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#7A8194]">
                {t.settings.soundDescriptions[settings.soundTheme]}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="setting-sound-volume" className="text-[#9DA4B3]">
                  {t.settings.masterVolume}
                </label>
                <span className="font-mono tabular-nums text-[#E6E8EE]">
                  {Math.round(settings.soundVolume * 100)}%
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <button
                  type="button"
                  data-sound="none"
                  aria-label={settings.soundEnabled ? 'Mute interface sounds' : 'Unmute interface sounds'}
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  className="rounded-md border border-[#2C303D] bg-[#191C24] p-1.5 text-[#AEB5C4] hover:border-[#3D4356] hover:text-white"
                >
                  {settings.soundEnabled && settings.soundVolume > 0 ? (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-[#7B8294]" aria-hidden="true" />
                  )}
                </button>
                <input
                  id="setting-sound-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={settings.soundVolume}
                  onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) })}
                  className="studio-range flex-1"
                />
                <button
                  type="button"
                  data-sound="none"
                  disabled={settings.soundVolume <= 0}
                  onClick={handlePreviewSound}
                  className="rounded-md border border-[#323747] bg-[#1D202A] px-2.5 py-1.5 text-[11.5px] font-medium text-[#D8DCE6] hover:bg-[#262B38] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  {t.settings.testClick}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Memory & Tiling Settings */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
          {t.settings.memoryTitle}
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="setting-tile-size" className="block text-xs text-[#9DA4B3]">
              {t.settings.defaultTileSize}
            </label>
            <select
              id="setting-tile-size"
              value={settings.tileSize}
              onChange={(e) => onUpdateSettings({ tileSize: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] py-2 pl-3 pr-8 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
            >
              <option value={0}>Auto (Adaptive to device)</option>
              <option value={128}>128 × 128 px (Safest / Mobile)</option>
              <option value={160}>160 × 160 px</option>
              <option value={192}>192 × 192 px (Balanced CPU/WASM)</option>
              <option value={256}>256 × 256 px (Standard GPU)</option>
              <option value={320}>320 × 320 px (Desktop GPU)</option>
            </select>
          </div>

          <div>
            <label htmlFor="setting-overlap" className="block text-xs text-[#9DA4B3]">
              {t.settings.tileOverlap} ({settings.tileOverlap} px)
            </label>
            <input
              id="setting-overlap"
              type="range"
              min={8}
              max={32}
              step={4}
              value={settings.tileOverlap}
              onChange={(e) => onUpdateSettings({ tileOverlap: Number(e.target.value) })}
              className="studio-range mt-3 w-full"
            />
            <p className="mt-1.5 text-[11px] text-[#7A8194]">
              Higher overlap reduces seam artifacts between tiles at the cost of extra tile compute.
            </p>
          </div>

          <div>
            <label htmlFor="setting-max-input" className="block text-xs text-[#9DA4B3]">
              {t.settings.maxInput} ({settings.maxInputMegapixels} MP)
            </label>
            <input
              id="setting-max-input"
              type="range"
              min={4}
              max={36}
              step={2}
              value={settings.maxInputMegapixels}
              onChange={(e) => onUpdateSettings({ maxInputMegapixels: Number(e.target.value) })}
              className="studio-range mt-3 w-full"
            />
          </div>

          <div>
            <label htmlFor="setting-max-output" className="block text-xs text-[#9DA4B3]">
              {t.settings.maxOutput} ({Math.round(settings.maxOutputPixels / 1_000_000)} MP)
            </label>
            <input
              id="setting-max-output"
              type="range"
              min={16_000_000}
              max={128_000_000}
              step={8_000_000}
              value={settings.maxOutputPixels}
              onChange={(e) => onUpdateSettings({ maxOutputPixels: Number(e.target.value) })}
              className="studio-range mt-3 w-full"
            />
          </div>
        </div>

        <div className="mt-5 space-y-4 border-t border-[#20232D] pt-4">
          <StudioToggle
            id="setting-two-stage-8x"
            label={t.settings.enableTwoStage8x}
            description={t.settings.enableTwoStage8xDesc}
            checked={settings.enableTwoStage8x}
            onChange={(checked) => onUpdateSettings({ enableTwoStage8x: checked })}
          />

          <StudioToggle
            id="setting-auto-unload"
            label={t.settings.autoUnload}
            description={t.settings.autoUnloadDesc}
            checked={settings.autoUnloadAfterRun}
            onChange={(checked) => onUpdateSettings({ autoUnloadAfterRun: checked })}
          />

          <StudioToggle
            id="setting-retain-results"
            label={t.settings.retainResults}
            description={t.settings.retainResultsDesc}
            checked={settings.retainResultsInHistory}
            onChange={(checked) => onUpdateSettings({ retainResultsInHistory: checked })}
          />

          <StudioToggle
            id="setting-queue-notify"
            label={t.settings.queueNotify}
            description={t.settings.queueNotifyDesc}
            checked={settings.queueNotificationsEnabled}
            onChange={(checked) => void handleToggleQueueNotify(checked)}
          />
        </div>
      </section>

      {/* Default Export & Filename Template */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
          {t.settings.exportTitle}
        </h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="setting-export-format" className="block text-xs text-[#9DA4B3]">
              {t.settings.format}
            </label>
            <select
              id="setting-export-format"
              value={settings.defaultExportFormat}
              onChange={(e) =>
                onUpdateSettings({ defaultExportFormat: e.target.value as ExportFormat })
              }
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] py-2 pl-3 pr-8 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
            >
              <option value="image/png">PNG (Lossless)</option>
              <option value="image/jpeg">JPEG (Compact)</option>
              <option value="image/webp">WEBP (Modern balanced)</option>
            </select>
          </div>
          <div>
            <label htmlFor="setting-jpeg-quality" className="block text-xs text-[#9DA4B3]">
              {t.settings.lossyQuality} ({Math.round(settings.defaultJpegQuality * 100)}%)
            </label>
            <input
              id="setting-jpeg-quality"
              type="range"
              min={0.5}
              max={1}
              step={0.01}
              value={settings.defaultJpegQuality}
              onChange={(e) => onUpdateSettings({ defaultJpegQuality: Number(e.target.value) })}
              className="studio-range mt-3 w-full"
            />
          </div>
        </div>

        <div className="mt-5 border-t border-[#20232D] pt-4">
          <label htmlFor="setting-filename-template" className="block text-xs font-medium text-[#E0E3EC]">
            {t.settings.filenameTemplate}
          </label>
          <p className="mt-1 text-[11px] text-[#8E95A5]">
            {t.settings.filenameTemplateDesc}
          </p>
          <input
            id="setting-filename-template"
            type="text"
            value={settings.exportFilenameTemplate}
            onChange={(e) => onUpdateSettings({ exportFilenameTemplate: e.target.value })}
            className="mt-2 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-3 py-2 font-mono text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FILENAME_TEMPLATE_TOKENS.map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    exportFilenameTemplate: `${settings.exportFilenameTemplate}${tok}`,
                  })
                }
                className="rounded border border-[#2C3140] bg-[#1A1D25] px-2 py-0.5 font-mono text-[11px] text-[#9FB3FF] hover:border-[#4F6EF7]/60 hover:text-white"
              >
                {tok}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-[#8E95A5]">
            {t.settings.preview}:{' '}
            <span className="font-mono text-[#D6DAE4]">{templatePreview}</span>
          </p>
        </div>
      </section>

      {/* PWA & Offline Storage */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
          {t.settings.offlineTitle}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#989FAE]">
          {t.settings.offlineDesc}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-2 rounded-md bg-[#4F6EF7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#607DF9]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t.header.installApp}
            </button>
          )}
          {isInstalled && (
            <span className="text-xs text-emerald-300">Running as installed standalone app</span>
          )}
          {isIOS && !isInstalled && (
            <span className="text-xs text-[#A5ACB9]">
              On iOS Safari, tap Share → Add to Home Screen to install.
            </span>
          )}

          <button
            type="button"
            onClick={() => void handleClearCaches()}
            className="inline-flex items-center gap-2 rounded-md border border-[#323747] bg-[#1A1D26] px-3.5 py-2 text-xs font-medium text-[#E0E3EC] hover:bg-[#242836]"
          >
            {t.settings.clearCache}
          </button>

          <button
            type="button"
            disabled={storedModelCount === 0 || clearingModels}
            onClick={() => void handleClearModels()}
            className="inline-flex items-center gap-2 rounded-md border border-red-500/30 bg-[#1E1518] px-3.5 py-2 text-xs font-medium text-red-200 hover:bg-[#281A1F] disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.settings.deleteAllModels(storedModelCount)}
          </button>
        </div>

        {cacheMessage && (
          <p className="mt-3 text-xs text-[#9DB1F9]">{cacheMessage}</p>
        )}
      </section>

      {/* Local Privacy Notice & Brand Attribution */}
      <section className="mt-6 rounded-lg border border-[#23262F] bg-[#14161B] p-6">
        <div className="mb-5 overflow-hidden rounded-md border border-[#23262F] bg-[#0B0C10]">
          <img
            src={brandLockup}
            alt="PIXELFORGE AI — Made by. Nythera"
            referrerPolicy="no-referrer"
            className="mx-auto aspect-[16/9] w-full max-w-lg object-cover"
          />
        </div>
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#6F8DF9]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
              {t.settings.privacyTitle}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#989FAE]">
              {t.settings.privacyBody}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#7F8798]">
              Network access is only used to load initial application assets, web fonts, and any remote model weights you explicitly choose to download (or you can import local .onnx files directly).
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
