import { useCallback, useEffect, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface ComparisonSliderProps {
  originalUrl: string;
  enhancedUrl: string;
  originalAlt: string;
  width: number;
  height: number;
  showCheckerboard: boolean;
}

export function ComparisonSlider({
  originalUrl,
  enhancedUrl,
  originalAlt,
  width,
  height,
  showCheckerboard,
}: ComparisonSliderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      updateFromClientX(e.clientX);
    };
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging, updateFromClientX]);

  return (
    <div
      ref={containerRef}
      data-testid="comparison-slider"
      className={`relative select-none overflow-hidden rounded-sm ${
        showCheckerboard ? 'checkerboard-bg' : 'bg-[#090A0D]'
      }`}
      style={{ width: `${width}px`, height: `${height}px` }}
      onPointerDown={(e) => {
        e.stopPropagation();
        updateFromClientX(e.clientX);
        setDragging(true);
      }}
    >
      {/* Enhanced image (full right/underneath layer) */}
      <img
        src={enhancedUrl}
        alt={`Enhanced ${originalAlt}`}
        draggable={false}
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />

      {/* Original image clipped to left side */}
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${
          dragging ? '' : 'transition-[clip-path] duration-150 ease-out'
        }`}
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={originalUrl}
          alt={`Original ${originalAlt}`}
          draggable={false}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
      </div>

      {/* Labels pinned cleanly inside scrims */}
      <div className="pointer-events-none absolute left-3 top-3 rounded bg-black/70 px-2 py-1 text-[11px] font-medium text-[#E6E8EE]">
        Original
      </div>
      <div className="pointer-events-none absolute right-3 top-3 rounded bg-black/70 px-2 py-1 text-[11px] font-medium text-[#A9BCFF]">
        Enhanced
      </div>

      {/* Draggable divider line & handle */}
      <div
        className={`pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.8)] ${
          dragging ? '' : 'transition-[left] duration-150 ease-out'
        }`}
        style={{ left: `${position}%` }}
      >
        <button
          type="button"
          role="slider"
          aria-label="Before and after comparison divider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setPosition((p) => Math.max(0, p - 5));
            if (e.key === 'ArrowRight') setPosition((p) => Math.min(100, p + 5));
          }}
          className="pointer-events-auto absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border border-white/80 bg-[#14161B]/95 text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7]"
        >
          <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
