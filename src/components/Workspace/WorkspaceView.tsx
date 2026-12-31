import { Info, X } from 'lucide-react';
import type {
  AppError,
  AppSettings,
  BenchmarkRecord,
  EnhancedResult,
  EnhancementPresetId,
  HardwareInfo,
  ImageAnalysisResult,
  ImageMetadata,
  ProcessingProgress,
  UpscaleTarget,
} from '../../types/app';
import type { PixelCropRect } from '../../utils/cropMath';
import type { ModelDefinition } from '../../models/modelTypes';
import type { LoadedModelInfo } from '../../engine/AIEngine';
import type { StoredModelMeta } from '../../hooks/useModels';
import { ProcessingPanel } from '../ProcessingPanel/ProcessingPanel';
import { ImageUploader } from '../ImageUploader/ImageUploader';
import { ImageViewer } from '../ImageViewer/ImageViewer';
import { ExportPanel } from '../ExportPanel/ExportPanel';
import { ErrorBanner } from '../Common/ErrorBanner';

interface WorkspaceViewProps {
  image: ImageMetadata | null;
  imageFile: File | null;
  imageAnalysis: ImageAnalysisResult | null;
  isCropped: boolean;
  onResetCrop: () => void;
  onApplyCrop: (rect: PixelCropRect) => void;
  enhanced: EnhancedResult | null;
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
  progress: ProcessingProgress;
  onEnhance: (bypassWarning?: boolean) => void;
  onCancel: () => void;
  bypassMemoryConfirmed: boolean;
  onToggleBypassMemory: (checked: boolean) => void;
  error: AppError | null;
  onDismissError: () => void;
  onSwitchToWasm: () => void;
  fallbackNotice: string | null;
  onDismissFallbackNotice: () => void;
  onExportError: (message: string) => void;
}

export function WorkspaceView({
  image,
  imageFile,
  imageAnalysis,
  isCropped,
  onResetCrop,
  onApplyCrop,
  enhanced,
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
  progress,
  onEnhance,
  onCancel,
  bypassMemoryConfirmed,
  onToggleBypassMemory,
  error,
  onDismissError,
  onSwitchToWasm,
  fallbackNotice,
  onDismissFallbackNotice,
  onExportError,
}: WorkspaceViewProps) {
  return (
    <div className="pf-page-enter flex flex-1 flex-col xl:grid xl:grid-cols-[296px_minmax(0,1fr)_272px] xl:overflow-hidden">
      {/* Left panel */}
      <ProcessingPanel
        image={image}
        imageFile={imageFile}
        imageAnalysis={imageAnalysis}
        isCropped={isCropped}
        onResetCrop={onResetCrop}
        fileInputRef={fileInputRef}
        onFileSelected={onFileSelected}
        onInvalidFile={onInvalidFile}
        onRemoveImage={onRemoveImage}
        models={models}
        storedModels={storedModels}
        benchmarks={benchmarks}
        loadedModel={loadedModel}
        selectedModelId={selectedModelId}
        onSelectModel={onSelectModel}
        onLoadSelectedModel={onLoadSelectedModel}
        onGoToModels={onGoToModels}
        modelLoading={modelLoading}
        upscaleTarget={upscaleTarget}
        onUpscaleChange={onUpscaleChange}
        presetId={presetId}
        onPresetChange={onPresetChange}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        hardware={hardware}
        isProcessing={isProcessing}
        onEnhance={onEnhance}
        onCancel={onCancel}
        bypassMemoryConfirmed={bypassMemoryConfirmed}
        onToggleBypassMemory={onToggleBypassMemory}
      />

      {/* Center viewport */}
      <main className="order-1 flex min-w-0 flex-1 flex-col bg-[#090A0D] xl:order-none xl:overflow-hidden">
        {(error || fallbackNotice) && (
          <div className="space-y-2 border-b border-[#1E212B] bg-[#0D0E11] p-3">
            {error && (
              <ErrorBanner
                error={error}
                onDismiss={onDismissError}
                onSwitchToWasm={onSwitchToWasm}
              />
            )}
            {fallbackNotice && (
              <div
                role="status"
                className="flex items-start justify-between gap-3 rounded-lg border border-[#4F6EF7]/30 bg-[#141826] px-4 py-2.5 text-xs text-[#C7D4FA]"
              >
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7F9BFA]" aria-hidden="true" />
                  <span>{fallbackNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={onDismissFallbackNotice}
                  aria-label="Dismiss execution provider notice"
                  className="rounded p-0.5 text-[#8A9AC7] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex-1 min-h-0">
          {image ? (
            <ImageViewer
              image={image}
              enhanced={enhanced}
              isProcessing={isProcessing}
              progress={progress}
              showCheckerboard={settings.showCheckerboard}
              onCancelProcessing={onCancel}
              onRemoveImage={onRemoveImage}
              onApplyCrop={onApplyCrop}
            />
          ) : (
            <ImageUploader
              onFileSelected={onFileSelected}
              onInvalidFile={onInvalidFile}
              inputRef={fileInputRef}
            />
          )}
        </div>
      </main>

      {/* Right panel */}
      <ExportPanel
        image={image}
        enhanced={enhanced}
        upscaleTarget={upscaleTarget}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onExportError={onExportError}
      />
    </div>
  );
}
