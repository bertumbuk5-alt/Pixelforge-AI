import { AlertTriangle, Cpu, Layers, Loader2, Play, RotateCcw, ShieldCheck, Square, Trash2 } from 'lucide-react';
import type {
  AppSettings,
  BenchmarkRecord,
  EnhancementPresetId,
  HardwareInfo,
  ImageAnalysisResult,
  ImageMetadata,
  UpscaleTarget,
} from '../../types/app';
import type { ModelDefinition } from '../../models/modelTypes';
import type { LoadedModelInfo } from '../../engine/AIEngine';
import type { StoredModelMeta } from '../../hooks/useModels';
import { ImageUploader } from '../ImageUploader/ImageUploader';
import { formatBytes, formatDimensions, formatDuration, formatMegapixels } from '../../utils/formatters';
import { ENHANCEMENT_PRESETS } from '../../utils/imageAnalysis';
import { assessMemorySafety, planUpscalePipeline } from '../../utils/tileMath';
import { estimateDurationFromBenchmarks } from '../../utils/etaEstimator';
import { StudioToggle } from '../Common/StudioToggle';
import { useLanguage } from '../../i18n/LanguageContext';

interface ProcessingPanelProps {
  image: ImageMetadata | null;
  imageFile: File | null;
  imageAnalysis: ImageAnalysisResult | null;
  isCropped: boolean;
  onResetCrop: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onFileSelected: (file: File) => void;
  onInvalidFile: (message: string) => void;
  onRemoveImage: () => void;
  models: ModelDefinition[];
  storedModels: StoredModelMeta[];
  benchmarks: BenchmarkRecord[];
  loadedModel: LoadedModelInfo | null;
  selectedModelId: string;
  onSelectModel: (id: string) => void;
  onLoadSelectedModel: () => void;
  onGoToModels: () => void;
  modelLoading: boolean;
  upscaleTarget: UpscaleTarget;
  onUpscaleChange: (scale: UpscaleTarget) => void;
  presetId: EnhancementPresetId;
  onPresetChange: (preset: EnhancementPresetId) => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  hardware: HardwareInfo | null;
  isProcessing: boolean;
  onEnhance: (bypassWarning?: boolean) => void;
  onCancel: () => void;
  bypassMemoryConfirmed: boolean;
  onToggleBypassMemory: (checked: boolean) => void;
}

export function ProcessingPanel({
  image,
  imageAnalysis,
  isCropped,
  onResetCrop,
  fileInputRef,
  onFileSelected,
  onInvalidFile,
  onRemoveImage,
  models,
  storedModels,
  benchmarks,
  loadedModel,
  selectedModelId,
  onSelectModel,
  onLoadSelectedModel,
  onGoToModels,
  modelLoading,
  upscaleTarget,
  onUpscaleChange,
  presetId,
  onPresetChange,
  settings,
  onUpdateSettings,
  hardware,
  isProcessing,
  onEnhance,
  onCancel,
  bypassMemoryConfirmed,
  onToggleBypassMemory,
}: ProcessingPanelProps) {
  const { t } = useLanguage();
  const storedIds = new Set(storedModels.map((m) => m.modelId));
  const selectedDef = models.find((m) => m.id === selectedModelId) ?? models[0];
  const isSelectedStored = selectedDef ? storedIds.has(selectedDef.id) : false;
  const isSelectedLoaded = loadedModel?.modelId === selectedDef?.id;

  const pipeline = image && selectedDef
    ? planUpscalePipeline({
        inputWidth: image.width,
        inputHeight: image.height,
        targetScale: upscaleTarget,
        modelNativeScale: selectedDef.nativeUpscaleFactor,
        supportsTwoStage8x: selectedDef.supportsTwoStage8x,
        enableTwoStage8x: settings.enableTwoStage8x,
      })
    : null;

  const safety = image
    ? assessMemorySafety({
        inputWidth: image.width,
        inputHeight: image.height,
        targetScale: upscaleTarget,
        maxInputMegapixels: settings.maxInputMegapixels,
        maxOutputPixels: settings.maxOutputPixels,
        isMobile: hardware?.isMobile ?? false,
      })
    : null;

  const canEnhance = Boolean(
    image &&
      loadedModel &&
      !isProcessing &&
      !modelLoading &&
      (safety?.safe || bypassMemoryConfirmed) &&
      !(upscaleTarget === 8 && loadedModel.nativeUpscaleFactor === 2) &&
      !(upscaleTarget === 8 && loadedModel.nativeUpscaleFactor === 4 && !settings.enableTwoStage8x)
  );

  return (
    <aside className="pf-panel-enter order-2 flex flex-col border-b border-[#23262F] bg-[#14161B] xl:order-none xl:h-full xl:overflow-y-auto xl:border-b-0 xl:border-r">
      {/* Image section */}
      <section className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
            {t.workspace.sourceImage}
          </h2>
          {isCropped && (
            <button
              type="button"
              onClick={onResetCrop}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7E98F9] hover:text-[#A3B6FC]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              {t.workspace.resetCrop}
            </button>
          )}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <ImageUploader
              compact
              label={image ? t.workspace.replaceImage : t.workspace.loadImage}
              inputRef={image ? fileInputRef : undefined}
              onFileSelected={onFileSelected}
              onInvalidFile={onInvalidFile}
            />
          </div>
          {image && (
            <button
              type="button"
              onClick={onRemoveImage}
              title={t.workspace.removeImage}
              aria-label="Remove source image"
              className="inline-flex h-[38px] shrink-0 items-center justify-center rounded-md border border-[#2C303D] bg-[#191C24] px-2.5 text-[#9DA4B3] transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {image ? (
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.file}</dt>
              <dd className="truncate font-medium text-[#E0E3EC]" title={image.name}>
                {image.name}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.dimensions}</dt>
              <dd className="font-mono tabular-nums text-[#E0E3EC]">
                {formatDimensions(image.width, image.height)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.area}</dt>
              <dd className="font-mono tabular-nums text-[#B8BECA]">
                {formatMegapixels(image.width, image.height)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.size}</dt>
              <dd className="font-mono tabular-nums text-[#B8BECA]">
                {formatBytes(image.fileSizeBytes)} · {image.mimeType.replace('image/', '').toUpperCase()}
              </dd>
            </div>
            {imageAnalysis && (
              <div className="mt-3 border-t border-[#222631] pt-3 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#9CA5B8] font-medium">{t.workspace.localAnalysis}</span>
                  <span className="font-mono text-[11px] text-[#7E98F9]">
                    {imageAnalysis.aspectRatioLabel}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="text-[#82899A]">{t.workspace.sharpnessNoise}</span>
                  <span className="font-mono capitalize text-[#C8CEDB]">
                    {imageAnalysis.blurLabel} / {imageAnalysis.noiseLabel}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#9DA4B3]">
                  {imageAnalysis.recommendedStrategy}
                </p>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUpscaleChange(imageAnalysis.recommendedScale);
                      onPresetChange(imageAnalysis.recommendedPreset);
                    }}
                    className="text-[11px] font-medium text-[#7E98F9] hover:text-[#A3B6FC]"
                  >
                    {t.workspace.applySuggestion(imageAnalysis.recommendedScale)}
                  </button>
                </div>
                <p className="text-[10.5px] leading-snug text-[#6E7688]">
                  {t.workspace.heuristicNote}
                </p>
              </div>
            )}
          </dl>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-[#7F8798]">
            {t.workspace.noImage}
          </p>
        )}
      </section>

      <hr className="border-[#20232C]" />

      {/* AI Model section */}
      <section className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
            {t.workspace.aiModel}
          </h2>
          <button
            type="button"
            onClick={onGoToModels}
            className="text-xs font-medium text-[#7E98F9] transition-colors hover:text-[#A3B6FC] whitespace-nowrap shrink-0"
          >
            {t.workspace.manage}
          </button>
        </div>

        <label htmlFor="workspace-model-select" className="sr-only">
          Select AI model
        </label>
        <select
          id="workspace-model-select"
          value={selectedModelId}
          onChange={(e) => onSelectModel(e.target.value)}
          className="mt-3 w-full truncate rounded-md border border-[#2C303D] bg-[#191C24] py-2 pl-3 pr-8 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
        >
          {models.map((m) => {
            const cached = storedIds.has(m.id);
            const suffix =
              m.configStatus === 'unconfigured'
                ? ' (Not configured)'
                : cached
                ? ' (Stored locally)'
                : ' (Download needed)';
            return (
              <option key={m.id} value={m.id}>
                {m.displayName}
                {suffix}
              </option>
            );
          })}
        </select>

        {selectedDef && (
          <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[#8E95A5]">
            <span>Native {selectedDef.nativeUpscaleFactor}×</span>
            <span className="font-mono">
              {isSelectedLoaded
                ? `Loaded (${loadedModel?.actualProvider.toUpperCase()})`
                : isSelectedStored
                ? 'Ready locally'
                : selectedDef.configStatus === 'unconfigured'
                ? 'Not configured'
                : 'Not downloaded'}
            </span>
          </div>
        )}

        <div className="mt-3">
          {isSelectedStored ? (
            <button
              type="button"
              disabled={modelLoading || isProcessing || isSelectedLoaded}
              onClick={onLoadSelectedModel}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#313647] bg-[#1D202A] px-3 py-2 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#252936] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {modelLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  {t.workspace.loadingRuntime}
                </>
              ) : isSelectedLoaded ? (
                <>
                  <Cpu className="h-3.5 w-3.5 text-[#7F9BFA]" aria-hidden="true" />
                  {t.workspace.modelLoaded}
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.workspace.loadModel}
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToModels}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#313647] bg-[#191C24] px-3 py-2 text-xs font-medium text-[#CBD0DC] transition-colors hover:bg-[#222632]"
            >
              {selectedDef?.configStatus === 'unconfigured'
                ? t.workspace.importLocalOnnx
                : t.workspace.downloadOrImport}
            </button>
          )}
        </div>
      </section>

      <hr className="border-[#20232C]" />

      {/* Upscale Factor & Quick Controls */}
      <section className="p-5">
        <h2 className="font-display text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
          {t.workspace.upscaleTarget}
        </h2>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-md bg-[#1A1D25] p-1">
          {([2, 4, 8] as const).map((scale) => {
            const active = upscaleTarget === scale;
            return (
              <button
                key={scale}
                type="button"
                onClick={() => onUpscaleChange(scale)}
                className={`rounded py-2 text-xs font-semibold font-mono transition-colors ${
                  active
                    ? 'bg-[#4F6EF7] text-white'
                    : 'text-[#989FAE] hover:bg-white/5 hover:text-[#E6E8EE]'
                }`}
              >
                {scale}×
              </button>
            );
          })}
        </div>

        <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#7F8798]">
          {t.workspace.dimensionCaveat}
        </p>

        {/* Honest pipeline strategy selector */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="workspace-preset-select" className="text-[#8E95A5]">
              {t.workspace.pipelineStrategy}
            </label>
          </div>
          <select
            id="workspace-preset-select"
            value={presetId}
            onChange={(e) => {
              const next = e.target.value as EnhancementPresetId;
              onPresetChange(next);
            }}
            className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-2.5 py-1.5 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
          >
            {ENHANCEMENT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[10.5px] leading-snug text-[#737B8E]">
            {ENHANCEMENT_PRESETS.find((p) => p.id === presetId)?.note}
          </p>
        </div>

        {pipeline?.warning && (
          <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/25 bg-[#1B1812] p-2.5 text-[11.5px] leading-relaxed text-amber-200/90">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>{pipeline.warning}</span>
          </div>
        )}

        {safety && safety.messages.length > 0 && (
          <div className="mt-3 space-y-2 rounded-md border border-amber-500/30 bg-[#1D1612] p-2.5 text-[11.5px] leading-relaxed text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              <div>{safety.messages.join(' ')}</div>
            </div>
            {!safety.safe && (
              <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11.5px] text-[#E8D5C5]">
                <input
                  type="checkbox"
                  checked={bypassMemoryConfirmed}
                  onChange={(e) => onToggleBypassMemory(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#4F6EF7]"
                />
                Proceed despite memory warning
              </label>
            )}
          </div>
        )}

        {/* Tile quick controls */}
        <div className="mt-4 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="workspace-tile-size" className="text-[#8E95A5]">
                {t.workspace.tileSize}
              </label>
              <span className="font-mono tabular-nums text-[#D4D8E3]">
                {settings.tileSize === 0
                  ? `Auto (${hardware?.recommendedTileSize ?? 192}px)`
                  : `${settings.tileSize}px`}
              </span>
            </div>
            <select
              id="workspace-tile-size"
              value={settings.tileSize}
              onChange={(e) => onUpdateSettings({ tileSize: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-md border border-[#2C303D] bg-[#191C24] px-2.5 py-1.5 text-xs text-[#E6E8EE] outline-none focus:border-[#4F6EF7]"
            >
              <option value={0}>Auto (Adaptive)</option>
              <option value={128}>128 px (Conservative / Mobile)</option>
              <option value={160}>160 px</option>
              <option value={192}>192 px (Balanced CPU)</option>
              <option value={256}>256 px (Standard GPU)</option>
              <option value={320}>320 px (Large GPU VRAM)</option>
            </select>
          </div>

          <StudioToggle
            id="workspace-preserve-alpha"
            label={t.workspace.preserveAlpha}
            checked={settings.preserveTransparency}
            onChange={(checked) => onUpdateSettings({ preserveTransparency: checked })}
          />
        </div>
      </section>

      {/* Action CTA */}
      <div className="mt-auto border-t border-[#20232C] p-5">
        {image && (() => {
          const eta = estimateDurationFromBenchmarks({
            benchmarks,
            modelId: selectedModelId,
            inputWidth: image.width,
            inputHeight: image.height,
            targetScale: upscaleTarget,
            executionMode: settings.executionMode,
          });
          return (
            <div className="mb-3 rounded-md border border-[#222631] bg-[#101218] px-3 py-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#82899A]">{t.workspace.estimatedEta}</span>
                <span className="font-mono tabular-nums text-[#E0E3EC]">
                  {eta.available && eta.lowMs !== null && eta.highMs !== null
                    ? `${formatDuration(eta.lowMs)} – ${formatDuration(eta.highMs)}`
                    : '—'}
                </span>
              </div>
              <p className="mt-0.5 text-[10.5px] text-[#6E7688]">
                {eta.available && eta.providerBasis
                  ? t.workspace.basedOnBenchmarks(eta.sampleCount, eta.providerBasis)
                  : t.workspace.noBenchmarkEta}
              </p>
            </div>
          );
        })()}

        {isProcessing ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-red-500/40 bg-[#231519] py-2.5 text-sm font-medium text-red-200 transition-colors hover:bg-[#2F1B20]"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {t.workspace.cancelEnhancement}
          </button>
        ) : (
          <button
            type="button"
            disabled={!canEnhance}
            onClick={() => onEnhance(bypassMemoryConfirmed)}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#4F6EF7] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#607DF9] disabled:cursor-not-allowed disabled:bg-[#272B38] disabled:text-[#7A8194] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {t.workspace.enhanceImage}
          </button>
        )}

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#7D8596]">
          <ShieldCheck className="h-3 w-3 shrink-0 text-[#6F8DF9]" aria-hidden="true" />
          <span>{t.workspace.privacyNote}</span>
        </div>
      </div>
    </aside>
  );
}
