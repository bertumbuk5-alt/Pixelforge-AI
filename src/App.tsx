import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppError,
  EnhancedResult,
  EnhancementPresetId,
  ImageAnalysisResult,
  ImageMetadata,
  NavTab,
  UpscaleTarget,
} from './types/app';
import { AppSidebar } from './components/Navigation/AppSidebar';
import { AppHeader } from './components/Header/AppHeader';
import { BottomStatusBar } from './components/StatusBar/BottomStatusBar';
import { WorkspaceView } from './components/Workspace/WorkspaceView';
import { ModelManagerView } from './components/ModelManager/ModelManagerView';
import { ModelLabView } from './components/ModelLab/ModelLabView';
import { QueueView } from './components/Queue/QueueView';
import { HistoryView } from './components/History/HistoryView';
import { BenchmarkView } from './components/Benchmark/BenchmarkView';
import { StorageManagerView } from './components/Storage/StorageManagerView';
import { HardwarePanelView } from './components/HardwarePanel/HardwarePanelView';
import { SettingsView } from './components/Settings/SettingsView';
import { OfflineNotice } from './components/Common/OfflineNotice';
import { ToastHost } from './components/Common/ToastHost';
import { useSettings } from './hooks/useSettings';
import { useHardware } from './hooks/useHardware';
import { useModels } from './hooks/useModels';
import { useAIEngine } from './hooks/useAIEngine';
import { useHistory } from './hooks/useHistory';
import { useBenchmarks } from './hooks/useBenchmarks';
import { useQueue } from './hooks/useQueue';
import { useInteractionPrefs } from './hooks/useInteractionPrefs';
import { useToasts } from './hooks/useToasts';
import { checkHasAlphaPixels, detectImageMimeFromName } from './utils/imageValidation';
import { analyzeRgbaSample } from './utils/imageAnalysis';
import { formatFilenameFromTemplate } from './utils/filenameTemplate';
import type { PixelCropRect } from './utils/cropMath';
import type { ModelCategory } from './models/modelTypes';
import { MODEL_REGISTRY } from './models/modelRegistry';
import { LanguageProvider } from './i18n/LanguageContext';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('workspace');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [image, setImage] = useState<ImageMetadata | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageAnalysis, setImageAnalysis] = useState<ImageAnalysisResult | null>(null);
  const [enhanced, setEnhanced] = useState<EnhancedResult | null>(null);
  const [upscaleTarget, setUpscaleTarget] = useState<UpscaleTarget>(4);
  const [presetId, setPresetId] = useState<EnhancementPresetId>('balanced');
  const [selectedModelId, setSelectedModelId] = useState<string>(MODEL_REGISTRY[0].id);
  const [bypassMemoryConfirmed, setBypassMemoryConfirmed] = useState(false);
  const [localError, setLocalError] = useState<AppError | null>(null);
  const [isCropped, setIsCropped] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const originalFileRef = useRef<File | null>(null);

  const { settings, updateSettings, resetSettings } = useSettings();
  const { prefersReducedMotion } = useInteractionPrefs(settings);
  const { toasts, pushToast, dismissToast } = useToasts();
  const { hardware, detecting, refresh: refreshHardware } = useHardware();
  const models = useModels();
  const engine = useAIEngine();
  const history = useHistory();
  const benchmarkStore = useBenchmarks();
  const queue = useQueue();

  // Revoke object URLs cleanly on replace/unmount
  useEffect(() => {
    return () => {
      if (image?.objectUrl) URL.revokeObjectURL(image.objectUrl);
    };
  }, [image?.objectUrl]);

  useEffect(() => {
    return () => {
      if (enhanced?.objectUrl) URL.revokeObjectURL(enhanced.objectUrl);
    };
  }, [enhanced?.objectUrl]);

  const handleToggleFavorite = useCallback(
    (modelId: string) => {
      const next = settings.favoriteModelId === modelId ? null : modelId;
      updateSettings({ favoriteModelId: next });
      pushToast(next ? 'Saved favorite model.' : 'Cleared favorite model.', 'info');
    },
    [pushToast, settings.favoriteModelId, updateSettings]
  );

  const handleRemoveImage = useCallback(() => {
    originalFileRef.current = null;
    setIsCropped(false);
    setImage(null);
    setImageFile(null);
    setImageAnalysis(null);
    setEnhanced(null);
    setLocalError(null);
    setBypassMemoryConfirmed(false);
    engine.clearError();
    pushToast('Removed image from workspace.', 'info');
  }, [engine, pushToast]);

  const handleFileSelected = useCallback(
    async (file: File, options?: { preserveOriginal?: boolean }) => {
      setLocalError(null);
      engine.clearError();
      setBypassMemoryConfirmed(false);
      if (!options?.preserveOriginal) {
        originalFileRef.current = file;
        setIsCropped(false);
      }

      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () =>
            reject(new Error('Could not decode image file. It may be corrupted or unsupported.'));
          el.src = objectUrl;
        });

        let hasAlpha = false;
        let analysis: ImageAnalysisResult | null = null;
        const mimeType = detectImageMimeFromName(file);

        try {
          const sampleCanvas = document.createElement('canvas');
          const sw = Math.min(256, img.naturalWidth);
          const sh = Math.min(256, img.naturalHeight);
          sampleCanvas.width = sw;
          sampleCanvas.height = sh;
          const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(img, 0, 0, sw, sh);
            const rgba = ctx.getImageData(0, 0, sw, sh).data;
            if (mimeType === 'image/png' || mimeType === 'image/webp') {
              hasAlpha = checkHasAlphaPixels(rgba);
            }
            analysis = analyzeRgbaSample({
              rgba,
              sampleWidth: sw,
              sampleHeight: sh,
              originalWidth: img.naturalWidth,
              originalHeight: img.naturalHeight,
              hasAlpha,
            });
          }
        } catch {
          hasAlpha = false;
          analysis = null;
        }

        setEnhanced(null);
        setImageFile(file);
        setImageAnalysis(analysis);
        setImage({
          name: file.name,
          mimeType,
          fileSizeBytes: file.size,
          width: img.naturalWidth,
          height: img.naturalHeight,
          hasAlpha,
          objectUrl,
          lastModified: file.lastModified,
        });
        setActiveTab('workspace');
        pushToast(`Loaded ${file.name} (${img.naturalWidth}×${img.naturalHeight})`, 'success');
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        const message =
          err instanceof Error ? err.message : 'The selected file could not be decoded.';
        setLocalError({
          code: 'UNSUPPORTED_IMAGE_FORMAT',
          title: 'Unable to open image',
          message,
          timestamp: Date.now(),
        });
        pushToast(message, 'error');
      }
    },
    [engine, pushToast]
  );

  const handleApplyCrop = useCallback(
    async (rect: PixelCropRect) => {
      if (!image) return;
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Failed to load image for cropping.'));
          el.src = image.objectUrl;
        });
        const canvas = document.createElement('canvas');
        canvas.width = rect.width;
        canvas.height = rect.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable.');
        ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Could not encode cropped image.'))),
            image.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png',
            0.95
          );
        });
        const croppedFile = new File([blob], image.name, { type: blob.type });
        setIsCropped(true);
        await handleFileSelected(croppedFile, { preserveOriginal: true });
        pushToast(`Cropped to ${rect.width}×${rect.height} px`, 'success');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Crop failed.', 'error');
      }
    },
    [handleFileSelected, image, pushToast]
  );

  const handleResetCrop = useCallback(() => {
    if (!originalFileRef.current) return;
    setIsCropped(false);
    void handleFileSelected(originalFileRef.current);
  }, [handleFileSelected]);

  const handleInvalidFile = useCallback((message: string) => {
    setLocalError({
      code: 'UNSUPPORTED_IMAGE_FORMAT',
      title: 'Unsupported image format',
      message,
      timestamp: Date.now(),
    });
  }, []);

  const handleLoadModelById = useCallback(
    async (modelId: string, overrideMode?: 'auto' | 'gpu' | 'cpu') => {
      setLocalError(null);
      const record = await models.getStoredModelRecord(modelId);
      if (!record) {
        setLocalError({
          code: 'NO_MODEL_LOADED',
          title: 'Model not stored locally',
          message: 'Download this model or import a local .onnx file from Model Marketplace first.',
          timestamp: Date.now(),
        });
        return;
      }
      setSelectedModelId(modelId);
      try {
        const info = await engine.loadModel(record, overrideMode ?? settings.executionMode);
        await models.refresh();
        if (info.fellBackToWasm) {
          pushToast(`Loaded ${record.displayName} on CPU (WASM fallback)`, 'warning', 4500);
        } else {
          pushToast(`Loaded ${record.displayName} on ${info.actualProvider.toUpperCase()}`, 'success');
        }
      } catch {
        // engine hook populates lastError
      }
    },
    [engine, models, pushToast, settings.executionMode]
  );

  const handleEnhance = useCallback(
    async (bypassWarning?: boolean) => {
      if (!imageFile || !image) return;
      setLocalError(null);
      const result = await engine.runEnhancement({
        file: imageFile,
        targetScale: upscaleTarget,
        settings,
        presetId,
        onAdaptiveAdjust: (msg) => pushToast(msg, 'warning', 4500),
        bypassMemoryWarning: bypassWarning,
      });
      if (result) {
        setEnhanced(result);
        await history.recordCompletion({
          fileName: image.name,
          inputWidth: image.width,
          inputHeight: image.height,
          result,
          retainResult: settings.retainResultsInHistory,
          source: 'workspace',
        });
        await models.refresh();
        pushToast(
          `Enhanced to ${result.width}×${result.height} on ${result.providerUsed.toUpperCase()}`,
          'success'
        );
      }
    },
    [engine, history, image, imageFile, models, presetId, pushToast, settings, upscaleTarget]
  );

  const handleSwitchToWasm = useCallback(async () => {
    updateSettings({ executionMode: 'cpu' });
    engine.clearError();
    setLocalError(null);
    const targetId = engine.loadedModel?.modelId ?? selectedModelId;
    const exists = models.storedModels.some((m) => m.modelId === targetId);
    if (exists) {
      await handleLoadModelById(targetId, 'cpu');
    }
  }, [engine, handleLoadModelById, models.storedModels, selectedModelId, updateSettings]);

  const handleQuickExport = useCallback(() => {
    if (!enhanced || !image) return;
    const url = URL.createObjectURL(enhanced.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = formatFilenameFromTemplate(settings.exportFilenameTemplate, {
      originalName: image.name,
      modelName: enhanced.modelName,
      scaleFactor: enhanced.scaleFactor,
      mimeType: enhanced.mimeType,
      width: enhanced.width,
      height: enhanced.height,
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    pushToast('Exported enhanced image locally.', 'success');
  }, [enhanced, image, pushToast, settings.exportFilenameTemplate]);

  const handleQuickOpenImage = useCallback(() => {
    setActiveTab('workspace');
    setTimeout(() => {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
        fileInputRef.current.click();
      }
    }, 0);
  }, []);

  const handleImportLocalModel = useCallback(
    async (opts: {
      file: File;
      displayName?: string;
      nativeUpscaleFactor: 2 | 4;
      expectedSha256?: string;
      category?: ModelCategory;
    }) => {
      const record = await models.importLocalModel(opts);
      setSelectedModelId(record.modelId);
    },
    [models]
  );

  const activeError = localError ?? engine.lastError;
  const queueWaitingCount = queue.jobs.filter((j) => j.status === 'waiting').length;

  return (
    <LanguageProvider
      language={settings.language}
      onChangeLanguage={(lang) => updateSettings({ language: lang })}
    >
    <div className="flex min-h-screen bg-[#0D0E11] text-[#E6E8EE] xl:h-screen xl:overflow-hidden">
      <AppSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        queueWaitingCount={queueWaitingCount}
        storedModelCount={models.storedModels.length}
      />

      <div className="flex min-w-0 flex-1 flex-col xl:overflow-hidden">
        <AppHeader
          activeTab={activeTab}
          hasEnhancedImage={Boolean(enhanced)}
          onQuickOpenImage={handleQuickOpenImage}
          onQuickExport={handleQuickExport}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <div className="flex flex-1 flex-col min-h-0 xl:overflow-hidden">
          {activeTab === 'workspace' && (
            <WorkspaceView
              image={image}
              imageFile={imageFile}
              imageAnalysis={imageAnalysis}
              isCropped={isCropped}
              onResetCrop={handleResetCrop}
              onApplyCrop={(r) => void handleApplyCrop(r)}
              enhanced={enhanced}
              fileInputRef={fileInputRef}
              onFileSelected={(f) => void handleFileSelected(f)}
              onInvalidFile={handleInvalidFile}
              onRemoveImage={handleRemoveImage}
              models={models.allModels}
              storedModels={models.storedModels}
              benchmarks={benchmarkStore.benchmarks}
              loadedModel={engine.loadedModel}
              selectedModelId={selectedModelId}
              onSelectModel={setSelectedModelId}
              onLoadSelectedModel={() => void handleLoadModelById(selectedModelId)}
              onGoToModels={() => setActiveTab('marketplace')}
              modelLoading={engine.modelLoading}
              upscaleTarget={upscaleTarget}
              onUpscaleChange={(s) => {
                setUpscaleTarget(s);
                setBypassMemoryConfirmed(false);
              }}
              presetId={presetId}
              onPresetChange={setPresetId}
              settings={settings}
              onUpdateSettings={updateSettings}
              hardware={hardware}
              isProcessing={engine.isProcessing}
              progress={engine.progress}
              onEnhance={(b) => void handleEnhance(b)}
              onCancel={engine.cancel}
              bypassMemoryConfirmed={bypassMemoryConfirmed}
              onToggleBypassMemory={setBypassMemoryConfirmed}
              error={activeError}
              onDismissError={() => {
                setLocalError(null);
                engine.clearError();
              }}
              onSwitchToWasm={() => void handleSwitchToWasm()}
              fallbackNotice={engine.fallbackNotice}
              onDismissFallbackNotice={engine.clearFallbackNotice}
              onExportError={(msg) =>
                setLocalError({
                  code: 'INFERENCE_FAILED',
                  title: 'Export failed',
                  message: msg,
                  timestamp: Date.now(),
                })
              }
            />
          )}

          {activeTab === 'marketplace' && (
            <div className="flex-1 overflow-y-auto">
              <ModelManagerView
                models={models.allModels}
                storedModels={models.storedModels}
                downloads={models.downloads}
                storageEstimate={models.storageEstimate}
                isPersisted={models.isPersisted}
                storageAvailable={models.storageAvailable}
                loadedModel={engine.loadedModel}
                modelLoading={engine.modelLoading}
                favoriteModelId={settings.favoriteModelId}
                onToggleFavorite={handleToggleFavorite}
                onDownload={(m) => void models.startDownload(m)}
                onPauseDownload={models.pauseDownload}
                onCancelDownload={models.cancelDownload}
                onLoadModel={(id) => void handleLoadModelById(id)}
                onUnloadModel={() => void engine.unloadModel()}
                onDeleteModel={async (id) => {
                  if (engine.loadedModel?.modelId === id) {
                    await engine.unloadModel();
                  }
                  await models.deleteModel(id);
                }}
                onImportLocalModel={handleImportLocalModel}
                onRequestPersistence={() => void models.requestPersistence()}
              />
            </div>
          )}

          {activeTab === 'lab' && (
            <div className="flex-1 overflow-y-auto">
              <ModelLabView
                workspaceImage={image}
                workspaceImageFile={imageFile}
                models={models.allModels}
                storedModels={models.storedModels}
                settings={settings}
                favoriteModelId={settings.favoriteModelId}
                onToggleFavorite={handleToggleFavorite}
                onGoToMarketplace={() => setActiveTab('marketplace')}
                onRunComplete={async (opts) => {
                  await history.recordCompletion({
                    fileName: opts.fileName,
                    inputWidth: opts.inputWidth,
                    inputHeight: opts.inputHeight,
                    result: opts.result,
                    retainResult: settings.retainResultsInHistory,
                    source: 'lab',
                  });
                  await models.refresh();
                }}
              />
            </div>
          )}

          {activeTab === 'queue' && (
            <div className="flex-1 overflow-y-auto">
              <QueueView
                jobs={queue.jobs}
                isRunning={queue.isRunning}
                models={models.allModels}
                storedModels={models.storedModels}
                benchmarks={benchmarkStore.benchmarks}
                defaultModelId={selectedModelId}
                settings={settings}
                onUpdateSettings={updateSettings}
                onAddFiles={queue.addFiles}
                onRemoveJob={queue.removeJob}
                onMoveJob={queue.moveJob}
                onRetryJob={queue.retryJob}
                onCancelJob={queue.cancelJob}
                onStartQueue={() =>
                  void queue.startQueue({
                    settings,
                    onNotify: (m, t) => pushToast(m, t),
                    onJobCompleted: async (job, result) => {
                      await history.recordCompletion({
                        fileName: job.fileName,
                        inputWidth: job.width,
                        inputHeight: job.height,
                        result,
                        retainResult: settings.retainResultsInHistory,
                        source: 'queue',
                      });
                      await models.refresh();
                    },
                  })
                }
                onStopQueue={queue.stopQueue}
                onClearFinished={queue.clearFinished}
                onExportCompletedBatch={queue.exportCompletedBatch}
                onNotify={(m, t) => pushToast(m, t)}
                onGoToMarketplace={() => setActiveTab('marketplace')}
              />
            </div>
          )}

          {activeTab === 'history' && (
            <div className="flex-1 overflow-y-auto">
              <HistoryView
                records={history.records}
                onDelete={(id) => {
                  void history.deleteEntry(id).then(() => models.refresh());
                }}
                onClearAll={() => {
                  void history.clearHistory().then(() => {
                    void models.refresh();
                    pushToast('Cleared processing history (models preserved).', 'info');
                  });
                }}
                onGetRetainedBlob={history.getRetainedBlob}
                onNotify={(m, t) => pushToast(m, t)}
              />
            </div>
          )}

          {activeTab === 'benchmark' && (
            <div className="flex-1 overflow-y-auto">
              <BenchmarkView
                benchmarks={benchmarkStore.benchmarks}
                models={models.allModels}
                storedModels={models.storedModels}
                hardware={hardware}
                settings={settings}
                onAddBenchmark={async (rec) => {
                  await benchmarkStore.addBenchmark(rec);
                  await models.refresh();
                }}
                onDeleteBenchmark={async (id) => {
                  await benchmarkStore.deleteBenchmark(id);
                  await models.refresh();
                }}
                onClearBenchmarks={async () => {
                  await benchmarkStore.clearBenchmarks();
                  await models.refresh();
                  pushToast('Cleared benchmark history.', 'info');
                }}
                onGoToMarketplace={() => setActiveTab('marketplace')}
                onNotify={(m, t) => pushToast(m, t)}
              />
            </div>
          )}

          {activeTab === 'storage' && (
            <div className="flex-1 overflow-y-auto">
              <StorageManagerView
                storedModels={models.storedModels}
                storageEstimate={models.storageEstimate}
                isPersisted={models.isPersisted}
                onRefresh={() => void models.refresh()}
                onDeleteModel={async (id) => {
                  if (engine.loadedModel?.modelId === id) {
                    await engine.unloadModel();
                  }
                  await models.deleteModel(id);
                }}
                onClearHistory={history.clearHistory}
                onClearRetainedResults={history.clearRetainedResults}
                onClearBenchmarks={benchmarkStore.clearBenchmarks}
                onRequestPersistence={models.requestPersistence}
                onNotify={(m, t) => pushToast(m, t)}
              />
            </div>
          )}

          {activeTab === 'hardware' && (
            <div className="flex-1 overflow-y-auto">
              <HardwarePanelView
                hardware={hardware}
                detecting={detecting}
                onRefresh={() => void refreshHardware()}
                actualProvider={engine.actualProvider}
                loadedModel={engine.loadedModel}
                progress={engine.progress}
                settings={settings}
                onUpdateSettings={updateSettings}
                storedModels={models.storedModels}
                benchmarks={benchmarkStore.benchmarks}
                onGoToBenchmark={() => setActiveTab('benchmark')}
              />
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="flex-1 overflow-y-auto">
              <SettingsView
                settings={settings}
                onUpdateSettings={updateSettings}
                onResetSettings={() => {
                  resetSettings();
                  pushToast('Restored default settings.', 'info');
                }}
                onClearAllModels={async () => {
                  await engine.unloadModel();
                  await models.clearAllModels();
                }}
                storedModelCount={models.storedModels.length}
                prefersReducedMotion={prefersReducedMotion}
                onNotify={pushToast}
              />
            </div>
          )}
        </div>

        <BottomStatusBar
          progress={engine.progress}
          loadedModel={engine.loadedModel}
          actualProvider={engine.actualProvider}
          isProcessing={engine.isProcessing}
        />
      </div>

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
      <OfflineNotice />
    </div>
    </LanguageProvider>
  );
}
