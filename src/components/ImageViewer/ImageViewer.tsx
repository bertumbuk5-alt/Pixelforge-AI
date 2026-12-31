import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Columns2,
  Crop,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { EnhancedResult, ImageMetadata, ProcessingProgress } from '../../types/app';
import { ComparisonSlider } from '../ComparisonSlider/ComparisonSlider';
import { HistogramPanel } from './HistogramPanel';
import { formatDimensions, formatDuration } from '../../utils/formatters';
import {
  clampCropRect,
  computePresetCrop,
  toPixelCropRect,
  type NormalizedCropRect,
  type PixelCropRect,
} from '../../utils/cropMath';
import { useLanguage } from '../../i18n/LanguageContext';

interface ImageViewerProps {
  image: ImageMetadata;
  enhanced: EnhancedResult | null;
  isProcessing: boolean;
  progress: ProcessingProgress;
  showCheckerboard: boolean;
  onCancelProcessing: () => void;
  onRemoveImage: () => void;
  onApplyCrop: (rect: PixelCropRect) => void;
}

export function ImageViewer({
  image,
  enhanced,
  isProcessing,
  progress,
  showCheckerboard,
  onCancelProcessing,
  onRemoveImage,
  onApplyCrop,
}: ImageViewerProps) {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgBoxRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 640, height: 480 });
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [viewMode, setViewMode] = useState<'compare' | 'side-by-side' | 'original' | 'enhanced'>('compare');
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number; rx: number; ry: number } | null>(null);
  const [showHistogram, setShowHistogram] = useState(false);
  const [focusMode, setFocusMode] = useState(false);

  // Interactive crop state (#1)
  const [cropMode, setCropMode] = useState(false);
  const [cropRect, setCropRect] = useState<NormalizedCropRect>({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
  const cropDragStart = useRef<{ x: number; y: number } | null>(null);

  const displayW = enhanced && !cropMode ? enhanced.width : image.width;
  const displayH = enhanced && !cropMode ? enhanced.height : image.height;

  // Keyboard shortcuts for Focus Mode (F / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFocusMode((v) => !v);
      } else if (e.key === 'Escape') {
        if (cropMode) setCropMode(false);
        else if (focusMode) setFocusMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cropMode, focusMode]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [focusMode]);

  const fitScale = Math.min(
    Math.max(120, stageSize.width - 48) / Math.max(1, displayW),
    Math.max(120, stageSize.height - 48) / Math.max(1, displayH),
    4
  );

  const renderedW = Math.max(64, Math.round(displayW * fitScale * zoom));
  const renderedH = Math.max(64, Math.round(displayH * fitScale * zoom));

  const fitToScreen = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomToActualPixels = useCallback(() => {
    if (fitScale <= 0) return;
    const actualZoom = Math.min(16, Math.max(0.1, 1 / fitScale));
    setZoom(actualZoom);
    setPan({ x: 0, y: 0 });
  }, [fitScale]);

  const handleWheel = (e: React.WheelEvent) => {
    if (viewMode === 'side-by-side' || cropMode) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => Math.max(0.25, Math.min(16, z * factor)));
  };

  const handleLoupeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!loupeEnabled || cropMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = Math.max(0, Math.min(1, x / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, y / Math.max(1, rect.height)));
    setLoupePos({ x, y, rx, ry });
  };

  const enterCropMode = () => {
    setLoupeEnabled(false);
    setCropRect({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setCropMode(true);
  };

  const handleCropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !imgBoxRef.current) return;
    e.stopPropagation();
    const rect = imgBoxRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    cropDragStart.current = { x, y };
    setCropRect(clampCropRect({ x, y, width: 0.05, height: 0.05 }));
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropMode || !cropDragStart.current || !imgBoxRef.current) return;
    const rect = imgBoxRef.current.getBoundingClientRect();
    const cx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const cy = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const sx = cropDragStart.current.x;
    const sy = cropDragStart.current.y;
    setCropRect(
      clampCropRect({
        x: Math.min(sx, cx),
        y: Math.min(sy, cy),
        width: Math.max(0.05, Math.abs(cx - sx)),
        height: Math.max(0.05, Math.abs(cy - sy)),
      })
    );
  };

  const handleCropPointerUp = () => {
    cropDragStart.current = null;
  };

  const pixelCrop = toPixelCropRect(cropRect, image.width, image.height);
  const effectivePercent = Math.round(fitScale * zoom * 100);
  const loupeUrl = enhanced && viewMode !== 'original' ? enhanced.objectUrl : image.objectUrl;
  const loupeZoom = 3;

  return (
    <div
      className={
        focusMode
          ? 'fixed inset-0 z-50 flex flex-col bg-[#07080B]'
          : 'flex h-full min-h-[420px] flex-col bg-[#090A0D]'
      }
    >
      {/* Viewer toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E212B] bg-[#111319] px-3 py-2">
        <div className="flex items-center gap-1 rounded-md bg-[#181B24] p-0.5">
          {cropMode ? (
            <span className="px-2.5 py-1 text-xs font-medium text-[#9FB3FF]">
              {t.viewer.crop} · {pixelCrop.width}×{pixelCrop.height} px
            </span>
          ) : enhanced ? (
            <>
              {(
                [
                  { id: 'compare', label: t.viewer.slider },
                  { id: 'side-by-side', label: t.viewer.sideBySide },
                  { id: 'original', label: t.viewer.original },
                  { id: 'enhanced', label: t.viewer.enhanced },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === m.id
                      ? 'bg-[#282D3B] text-[#F1F3F8]'
                      : 'text-[#8F96A6] hover:text-[#D5D9E4]'
                  }`}
                >
                  {m.id === 'side-by-side' && <Columns2 className="h-3 w-3" aria-hidden="true" />}
                  {m.label}
                </button>
              ))}
            </>
          ) : (
            <span className="px-2.5 py-1 text-xs font-medium text-[#B8BECB]">
              {t.viewer.sourcePreview}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 text-xs text-[#989FAE]">
          {cropMode ? (
            <>
              <button
                type="button"
                onClick={() => setCropRect(computePresetCrop('full', image.width, image.height))}
                className="rounded px-2 py-1 text-xs text-[#AEB5C4] hover:bg-white/8 hover:text-white"
              >
                {t.viewer.fullFrame}
              </button>
              <button
                type="button"
                onClick={() => setCropRect(computePresetCrop('center50', image.width, image.height))}
                className="rounded px-2 py-1 text-xs text-[#AEB5C4] hover:bg-white/8 hover:text-white"
              >
                {t.viewer.center50}
              </button>
              <button
                type="button"
                onClick={() => setCropRect(computePresetCrop('square', image.width, image.height))}
                className="rounded px-2 py-1 text-xs text-[#AEB5C4] hover:bg-white/8 hover:text-white"
              >
                {t.viewer.square11}
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyCrop(pixelCrop);
                  setCropMode(false);
                }}
                className="ml-1 inline-flex items-center gap-1 rounded bg-[#4F6EF7] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#607DF9]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {t.viewer.applyCrop}
              </button>
              <button
                type="button"
                onClick={() => setCropMode(false)}
                className="inline-flex items-center gap-1 rounded border border-[#323747] bg-[#191C24] px-2.5 py-1 text-xs text-[#CBD0DC] hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {t.viewer.cancelCrop}
              </button>
            </>
          ) : (
            <>
              <span className="hidden 2xl:inline font-mono tabular-nums pr-2 text-[#7E8596]">
                {formatDimensions(displayW, displayH)}
              </span>
              <button
                type="button"
                onClick={enterCropMode}
                disabled={isProcessing}
                title={t.viewer.crop}
                aria-label={t.viewer.crop}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#AEB5C4] transition-colors hover:bg-white/8 hover:text-white disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.viewer.crop}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHistogram((v) => !v)}
                aria-pressed={showHistogram}
                title={t.viewer.histogram}
                aria-label={t.viewer.histogram}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  showHistogram
                    ? 'bg-[#4F6EF7]/20 text-[#9FB3FF]'
                    : 'text-[#AEB5C4] hover:bg-white/8 hover:text-white'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">{t.viewer.histogram}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoupeEnabled((v) => !v);
                  setLoupePos(null);
                }}
                aria-pressed={loupeEnabled}
                title="Toggle 3× pixel detail loupe"
                aria-label="Toggle pixel detail loupe"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  loupeEnabled
                    ? 'bg-[#4F6EF7]/20 text-[#9FB3FF]'
                    : 'text-[#AEB5C4] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.viewer.loupe}</span>
              </button>

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))}
                aria-label="Zoom out"
                className="rounded p-1.5 text-[#AEB5C4] transition-colors hover:bg-white/8 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="w-11 text-center font-mono tabular-nums text-[#E6E8EE]">
                {effectivePercent}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(16, z * 1.25))}
                aria-label="Zoom in"
                className="rounded p-1.5 text-[#AEB5C4] transition-colors hover:bg-white/8 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={fitToScreen}
                title={t.viewer.fit}
                aria-label="Fit image to screen"
                className="ml-0.5 inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#B9BFCB] transition-colors hover:bg-white/8 hover:text-white whitespace-nowrap shrink-0"
              >
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
                {t.viewer.fit}
              </button>
              <button
                type="button"
                onClick={zoomToActualPixels}
                title="View at 100% actual pixels"
                aria-label="View at 100 percent actual pixels"
                className="inline-flex items-center rounded px-2 py-1 font-mono text-xs text-[#B9BFCB] transition-colors hover:bg-white/8 hover:text-white whitespace-nowrap shrink-0"
              >
                1:1
              </button>
              {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={fitToScreen}
                  aria-label="Reset zoom and pan"
                  className="rounded p-1.5 text-[#8F96A6] transition-colors hover:bg-white/8 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setFocusMode((v) => !v)}
                aria-pressed={focusMode}
                title={focusMode ? `${t.viewer.exitFocus} (Esc)` : `${t.viewer.focus} (F)`}
                aria-label={focusMode ? t.viewer.exitFocus : t.viewer.focus}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  focusMode
                    ? 'bg-[#4F6EF7]/20 text-[#9FB3FF]'
                    : 'text-[#AEB5C4] hover:bg-white/8 hover:text-white'
                }`}
              >
                {focusMode ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden md:inline">
                  {focusMode ? t.viewer.exitFocus : t.viewer.focus}
                </span>
              </button>
              {!focusMode && (
                <button
                  type="button"
                  onClick={onRemoveImage}
                  title="Remove image from workspace"
                  aria-label="Remove image from workspace"
                  className="ml-0.5 inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[#A99EA4] transition-colors hover:bg-red-500/12 hover:text-red-300 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.viewer.remove}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Stage viewport */}
      <div
        ref={stageRef}
        data-testid="viewer-stage"
        onWheel={handleWheel}
        onPointerDown={(e) => {
          if (e.button !== 0 || loupeEnabled || cropMode || viewMode === 'side-by-side') return;
          setPanning(true);
          panStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
        }}
        onPointerMove={(e) => {
          if (panning) {
            setPan({
              x: panStart.current.panX + (e.clientX - panStart.current.x),
              y: panStart.current.panY + (e.clientY - panStart.current.y),
            });
          }
        }}
        onPointerUp={() => setPanning(false)}
        onPointerLeave={() => {
          setPanning(false);
          setLoupePos(null);
        }}
        className={`relative flex flex-1 items-center justify-center overflow-hidden ${
          cropMode || loupeEnabled
            ? 'cursor-crosshair'
            : panning
            ? 'cursor-grabbing'
            : zoom > 1 && viewMode !== 'side-by-side'
            ? 'cursor-grab'
            : 'cursor-default'
        }`}
      >
        {cropMode ? (
          <div className="flex flex-col items-center gap-2">
            <div
              ref={imgBoxRef}
              onPointerDown={handleCropPointerDown}
              onPointerMove={handleCropPointerMove}
              onPointerUp={handleCropPointerUp}
              className={`relative select-none overflow-hidden rounded-sm ${
                showCheckerboard && image.hasAlpha ? 'checkerboard-bg' : 'bg-[#090A0D]'
              }`}
              style={{ width: `${renderedW}px`, height: `${renderedH}px` }}
            >
              <img
                src={image.objectUrl}
                alt={image.name}
                draggable={false}
                className="h-full w-full object-contain pointer-events-none"
              />
              {/* Crop rectangle overlay with darkened outer mask */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute border-2 border-[#7F9BFA] shadow-[0_0_0_9999px_rgba(0,0,0,0.58)]"
                style={{
                  left: `${cropRect.x * 100}%`,
                  top: `${cropRect.y * 100}%`,
                  width: `${cropRect.width * 100}%`,
                  height: `${cropRect.height * 100}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-[#8E95A5]">{t.viewer.cropHint}</p>
          </div>
        ) : enhanced && viewMode === 'side-by-side' ? (
          <div className="grid h-full w-full grid-cols-1 gap-3 p-4 md:grid-cols-2">
            <figure className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#23262F] bg-[#101218]">
              <figcaption className="flex items-center justify-between border-b border-[#1E212B] px-3 py-1.5 text-[11px] text-[#989FAE]">
                <span>{t.viewer.original}</span>
                <span className="font-mono tabular-nums">{formatDimensions(image.width, image.height)}</span>
              </figcaption>
              <div
                className={`flex flex-1 items-center justify-center overflow-hidden p-2 ${
                  showCheckerboard && image.hasAlpha ? 'checkerboard-bg' : ''
                }`}
              >
                <img
                  src={image.objectUrl}
                  alt={`Original ${image.name}`}
                  draggable={false}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </figure>
            <figure className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#23262F] bg-[#101218]">
              <figcaption className="flex items-center justify-between border-b border-[#1E212B] px-3 py-1.5 text-[11px] text-[#9FB3FF]">
                <span>{t.viewer.enhanced} ({enhanced.providerUsed.toUpperCase()})</span>
                <span className="font-mono tabular-nums">{formatDimensions(enhanced.width, enhanced.height)}</span>
              </figcaption>
              <div
                className={`flex flex-1 items-center justify-center overflow-hidden p-2 ${
                  showCheckerboard && image.hasAlpha ? 'checkerboard-bg' : ''
                }`}
              >
                <img
                  src={enhanced.objectUrl}
                  alt={`Enhanced ${image.name}`}
                  draggable={false}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </figure>
          </div>
        ) : (
          <div
            style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}
            className="relative transition-transform duration-75 will-change-transform"
          >
            {enhanced && viewMode === 'compare' ? (
              <div onPointerMove={handleLoupeMove} onPointerLeave={() => setLoupePos(null)} className="relative">
                <ComparisonSlider
                  originalUrl={image.objectUrl}
                  enhancedUrl={enhanced.objectUrl}
                  originalAlt={image.name}
                  width={renderedW}
                  height={renderedH}
                  showCheckerboard={showCheckerboard && image.hasAlpha}
                />
              </div>
            ) : (
              <div
                onPointerMove={handleLoupeMove}
                onPointerLeave={() => setLoupePos(null)}
                className={`relative overflow-hidden rounded-sm ${
                  showCheckerboard && image.hasAlpha ? 'checkerboard-bg' : 'bg-[#090A0D]'
                }`}
                style={{ width: `${renderedW}px`, height: `${renderedH}px` }}
              >
                <img
                  src={enhanced && viewMode === 'enhanced' ? enhanced.objectUrl : image.objectUrl}
                  alt={enhanced && viewMode === 'enhanced' ? `Enhanced ${image.name}` : image.name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />

                {loupeEnabled && loupePos && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute z-20 h-36 w-36 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border border-[#7F9BFA] shadow-[0_8px_30px_rgba(0,0,0,0.65)]"
                    style={{
                      left: `${loupePos.x}px`,
                      top: `${loupePos.y}px`,
                      backgroundImage: `url("${loupeUrl}")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundSize: `${renderedW * loupeZoom}px ${renderedH * loupeZoom}px`,
                      backgroundPosition: `${-(loupePos.rx * renderedW * loupeZoom - 72)}px ${-(loupePos.ry * renderedH * loupeZoom - 72)}px`,
                      imageRendering: 'pixelated',
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* Histogram overlay (#9) */}
        {showHistogram && !isProcessing && (
          <HistogramPanel
            sourceUrl={image.objectUrl}
            enhancedUrl={enhanced?.objectUrl ?? null}
            onClose={() => setShowHistogram(false)}
          />
        )}

        {/* Real processing overlay */}
        {isProcessing && (
          <div className="pf-modal-backdrop absolute inset-0 z-20 flex items-center justify-center bg-[#090A0D]/78 backdrop-blur-[2px] p-4">
            <div className="pf-modal-card w-full max-w-sm rounded-xl border border-[#2C3140] bg-[#14161B] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#F1F3F8]">
                  {t.viewer.enhancingLocally}
                </h2>
                <span className="font-mono tabular-nums text-xs text-[#8CA4FF]">
                  {progress.percent}%
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#242834]">
                <div
                  className="pf-progress-active h-full bg-gradient-to-r from-[#4F6EF7] to-[#7C6BF5] transition-[width] duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>

              <p className="mt-3 text-xs text-[#B7BECC]">{progress.message}</p>

              <div className="mt-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#858C9E]">
                <span>{t.viewer.elapsed} {formatDuration(progress.elapsedMs)}</span>
                <span>
                  {progress.estimatedRemainingMs !== null
                    ? `ETA ${formatDuration(progress.estimatedRemainingMs)}`
                    : t.viewer.calculatingEta}
                </span>
              </div>

              <button
                type="button"
                onClick={onCancelProcessing}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#353B4C] bg-[#1D202A] py-2 text-xs font-medium text-[#E6E8EE] transition-colors hover:bg-[#272B38]"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                {t.viewer.cancelProcessing}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Viewer footer caption when enhanced result exists */}
      {enhanced && !isProcessing && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E212B] bg-[#111319] px-3 py-1.5 text-[11.5px] text-[#8E95A5]">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="font-mono tabular-nums text-[#C9CEDB]">
              {formatDimensions(image.width, image.height)} → {formatDimensions(enhanced.width, enhanced.height)}
            </span>
            <span aria-hidden="true" className="text-[#3C4151]">·</span>
            <span className="font-mono tabular-nums">
              {enhanced.tilesProcessed} tiles ({enhanced.tileSizeUsed}px{enhanced.tileSizeAdapted ? ', adapted' : ''})
            </span>
            <span aria-hidden="true" className="text-[#3C4151]">·</span>
            <span className="font-mono tabular-nums">{formatDuration(enhanced.durationMs)}</span>
          </div>
          <span className="font-mono text-[#88A2FF]">{enhanced.providerUsed.toUpperCase()}</span>
        </div>
      )}
    </div>
  );
}
