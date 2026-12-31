import { useState } from 'react';
import { AlertTriangle, Download, Loader2 } from 'lucide-react';
import type {
  AppSettings,
  EnhancedResult,
  ExecutionMode,
  ExportFormat,
  ImageMetadata,
  UpscaleTarget,
} from '../../types/app';
import {
  estimateExportSizeRange,
  formatBytes,
  formatDimensions,
  formatMegapixels,
} from '../../utils/formatters';
import { formatFilenameFromTemplate } from '../../utils/filenameTemplate';
import { decodeImageFileToImageData, imageDataToBlob } from '../../engine/ImageProcessor';
import { StudioToggle } from '../Common/StudioToggle';
import { useLanguage } from '../../i18n/LanguageContext';

interface ExportPanelProps {
  image: ImageMetadata | null;
  enhanced: EnhancedResult | null;
  upscaleTarget: UpscaleTarget;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportError: (message: string) => void;
}

const FORMAT_OPTIONS: Array<{ value: ExportFormat; label: string }> = [
  { value: 'image/png', label: 'PNG' },
  { value: 'image/jpeg', label: 'JPEG' },
  { value: 'image/webp', label: 'WEBP' },
];

export function ExportPanel({
  image,
  enhanced,
  upscaleTarget,
  settings,
  onUpdateSettings,
  onExportError,
}: ExportPanelProps) {
  const { t } = useLanguage();
  const [exportFormat, setExportFormat] = useState<ExportFormat>(settings.defaultExportFormat);
  const [jpegQuality, setJpegQuality] = useState<number>(settings.defaultJpegQuality);
  const [exporting, setExporting] = useState(false);

  const outW = enhanced ? enhanced.width : image ? Math.round(image.width * upscaleTarget) : 0;
  const outH = enhanced ? enhanced.height : image ? Math.round(image.height * upscaleTarget) : 0;
  const sizeEst =
    outW > 0 && outH > 0 ? estimateExportSizeRange(outW, outH, exportFormat, jpegQuality) : null;
  const isLargeExport = Boolean(sizeEst && sizeEst.maxBytes > 20 * 1024 * 1024);

  const filenamePreview = image
    ? formatFilenameFromTemplate(settings.exportFilenameTemplate, {
        originalName: image.name,
        modelName: enhanced?.modelName ?? 'model',
        scaleFactor: enhanced?.scaleFactor ?? upscaleTarget,
        mimeType: exportFormat,
        width: outW,
        height: outH,
      })
    : null;

  const handleDownload = async () => {
    if (!enhanced || !image) return;
    setExporting(true);
    try {
      let blobToDownload: Blob;
      if (exportFormat === 'image/png' && enhanced.mimeType === 'image/png') {
        blobToDownload = enhanced.blob;
      } else {
        // Re-encode natively in the browser without reducing dimensions
        const { imageData } = await decodeImageFileToImageData(enhanced.blob);
        blobToDownload = await imageDataToBlob(imageData, exportFormat, jpegQuality);
      }

      const url = URL.createObjectURL(blobToDownload);
      const a = document.createElement('a');
      a.href = url;
      a.download = formatFilenameFromTemplate(settings.exportFilenameTemplate, {
        originalName: image.name,
        modelName: enhanced.modelName,
        scaleFactor: enhanced.scaleFactor,
        mimeType: exportFormat,
        width: enhanced.width,
        height: enhanced.height,
      });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      onExportError(err instanceof Error ? err.message : 'Failed to encode and export image.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <aside className="pf-panel-enter order-3 flex flex-col border-t border-[#23262F] bg-[#14161B] xl:order-none xl:h-full xl:overflow-y-auto xl:border-l xl:border-t-0">
      {/* Output Summary */}
      <section className="p-5">
        <h2 className="font-display text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
          {t.workspace.outputResolution}
        </h2>

        {image ? (
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.targetSize}</dt>
              <dd className="font-mono tabular-nums text-[#F1F3F8]">
                {formatDimensions(outW, outH)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.megapixels}</dt>
              <dd className="font-mono tabular-nums text-[#B8BECA]">
                {formatMegapixels(outW, outH)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.aspectRatio}</dt>
              <dd className="font-mono tabular-nums text-[#B8BECA]">
                {t.workspace.preserved} ({(image.width / image.height).toFixed(2)}:1)
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#82899A]">{t.workspace.scaleFactor}</dt>
              <dd className="font-mono tabular-nums text-[#8AA4FF]">
                {enhanced ? `${enhanced.scaleFactor}×` : `${upscaleTarget}× (${t.workspace.estimated})`}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-[#7F8798]">
            {t.workspace.outputHint}
          </p>
        )}
      </section>

      <hr className="border-[#20232C]" />

      {/* Execution Mode */}
      <section className="p-5">
        <h2 className="font-display text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
          {t.workspace.processingMode}
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-md bg-[#1A1D25] p-1">
          {([
            { value: 'auto', label: 'Auto' },
            { value: 'gpu', label: 'GPU' },
            { value: 'cpu', label: 'CPU' },
          ] as Array<{ value: ExecutionMode; label: string }>).map((opt) => {
            const active = settings.executionMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ executionMode: opt.value })}
                className={`rounded py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#2B3040] text-[#F1F3F8]'
                    : 'text-[#8F96A6] hover:bg-white/5 hover:text-[#E6E8EE]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#7F8798]">
          {settings.executionMode === 'auto'
            ? t.workspace.autoDesc
            : settings.executionMode === 'gpu'
            ? t.workspace.gpuDesc
            : t.workspace.cpuDesc}
        </p>

        {image?.hasAlpha && (
          <div className="mt-4">
            <StudioToggle
              id="workspace-transparency-grid"
              label={t.workspace.showTransparencyGrid}
              checked={settings.showCheckerboard}
              onChange={(checked) => onUpdateSettings({ showCheckerboard: checked })}
            />
          </div>
        )}
      </section>

      <hr className="border-[#20232C]" />

      {/* Export Controls */}
      <section className="flex flex-1 flex-col p-5">
        <h2 className="font-display text-xs font-semibold tracking-[0.06em] text-[#A2A9B8] uppercase">
          {t.workspace.exportSettings}
        </h2>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-md bg-[#1A1D25] p-1">
          {FORMAT_OPTIONS.map((opt) => {
            const active = exportFormat === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setExportFormat(opt.value)}
                className={`rounded py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#2B3040] text-[#F1F3F8]'
                    : 'text-[#8F96A6] hover:bg-white/5 hover:text-[#E6E8EE]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {(exportFormat === 'image/jpeg' || exportFormat === 'image/webp') && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="export-quality-range" className="text-[#8E95A5]">
                {exportFormat === 'image/jpeg' ? 'JPEG Quality' : 'WEBP Quality'}
              </label>
              <span className="font-mono tabular-nums text-[#E6E8EE]">
                {Math.round(jpegQuality * 100)}%
              </span>
            </div>
            <input
              id="export-quality-range"
              type="range"
              min={0.5}
              max={1}
              step={0.01}
              value={jpegQuality}
              onChange={(e) => setJpegQuality(Number(e.target.value))}
              className="studio-range mt-2 w-full"
            />
          </div>
        )}

        {exportFormat === 'image/jpeg' && image?.hasAlpha && (
          <p className="mt-3 text-[11.5px] leading-relaxed text-amber-300/90">
            JPEG does not support transparency. Transparent regions will encode against a solid background.
          </p>
        )}

        {sizeEst && (
          <div className="mt-4 space-y-1.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[#82899A]">{t.workspace.estFileSize}</span>
              <span className="font-mono tabular-nums text-[#C9CEDB]">
                {formatBytes(sizeEst.minBytes)} – {formatBytes(sizeEst.maxBytes)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[#82899A]">{t.workspace.uncompressed}</span>
              <span className="font-mono tabular-nums text-[#7E8596]">
                {formatBytes(sizeEst.rawRgbaBytes)}
              </span>
            </div>
          </div>
        )}

        {isLargeExport && (
          <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/25 bg-[#1B1812] p-2.5 text-[11.5px] leading-relaxed text-amber-200/90">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span>Large output file expected. Encoding happens locally at full dimensions without silent downscaling.</span>
          </div>
        )}

        {filenamePreview && (
          <div className="mt-3 space-y-0.5 text-[11px]">
            <div className="text-[#82899A]">{t.workspace.filenamePreview}</div>
            <div className="truncate font-mono text-[#B9C2D6]" title={filenamePreview}>
              {filenamePreview}
            </div>
          </div>
        )}

        <div className="mt-auto pt-5">
          <button
            type="button"
            disabled={!enhanced || exporting}
            onClick={() => void handleDownload()}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#32384A] bg-[#1E222E] py-2.5 text-sm font-medium text-[#E6E8EE] transition-colors hover:bg-[#272D3C] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {exporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {t.workspace.encoding}
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                {t.workspace.downloadBtn(exportFormat.replace('image/', '').toUpperCase())}
              </>
            )}
          </button>
          {!enhanced && (
            <p className="mt-2 text-center text-[11px] text-[#7A8194]">
              {t.workspace.unlockExportHint}
            </p>
          )}
        </div>
      </section>
    </aside>
  );
}
