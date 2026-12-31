import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { computeHistogram, type HistogramData } from '../../utils/histogram';
import { useLanguage } from '../../i18n/LanguageContext';

interface HistogramPanelProps {
  sourceUrl: string;
  enhancedUrl: string | null;
  onClose: () => void;
}

function toPolyline(bins: Uint32Array, maxBin: number, w: number, h: number): string {
  const pts: string[] = [`0,${h}`];
  const denom = Math.max(1, maxBin);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * w;
    // Slight sqrt lift keeps thin histogram peaks visible without distorting zeros
    const norm = bins[i] === 0 ? 0 : Math.sqrt(bins[i] / denom);
    const y = h - norm * (h - 2);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push(`${w},${h}`);
  return pts.join(' ');
}

export function HistogramPanel({ sourceUrl, enhancedUrl, onClose }: HistogramPanelProps) {
  const { t } = useLanguage();
  const [target, setTarget] = useState<'source' | 'enhanced'>(enhancedUrl ? 'enhanced' : 'source');
  const [data, setData] = useState<HistogramData | null>(null);
  const activeUrl = target === 'enhanced' && enhancedUrl ? enhancedUrl : sourceUrl;

  useEffect(() => {
    if (!enhancedUrl && target === 'enhanced') setTarget('source');
  }, [enhancedUrl, target]);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        setData(computeHistogram(rgba));
      } catch {
        setData(null);
      }
    };
    img.src = activeUrl;
    return () => {
      cancelled = true;
    };
  }, [activeUrl]);

  const W = 256;
  const H = 84;

  return (
    <div
      role="region"
      aria-label={t.viewer.histTitle}
      className="pf-panel-enter absolute bottom-3 right-3 z-20 w-[290px] rounded-lg border border-[#2C3140] bg-[#111319]/95 p-3 shadow-2xl backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-[#DCE0EA]">
          {t.viewer.histTitle}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close histogram"
          className="rounded p-0.5 text-[#8E95A5] hover:bg-white/8 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {enhancedUrl && (
        <div className="mt-2 grid grid-cols-2 gap-1 rounded bg-[#1A1D25] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setTarget('source')}
            className={`rounded py-1 font-medium transition-colors ${
              target === 'source' ? 'bg-[#2B3040] text-[#F1F3F8]' : 'text-[#8F96A6] hover:text-white'
            }`}
          >
            {t.viewer.histSource}
          </button>
          <button
            type="button"
            onClick={() => setTarget('enhanced')}
            className={`rounded py-1 font-medium transition-colors ${
              target === 'enhanced' ? 'bg-[#2B3040] text-[#F1F3F8]' : 'text-[#8F96A6] hover:text-white'
            }`}
          >
            {t.viewer.histEnhanced}
          </button>
        </div>
      )}

      <div className="mt-2.5 overflow-hidden rounded border border-[#1E212B] bg-[#0A0B0F] p-1">
        {data ? (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-[84px] w-full"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon points={toPolyline(data.r, data.maxBin, W, H)} fill="rgba(239,68,68,0.28)" stroke="rgba(248,113,113,0.75)" strokeWidth="1" />
            <polygon points={toPolyline(data.g, data.maxBin, W, H)} fill="rgba(34,197,94,0.24)" stroke="rgba(74,222,128,0.7)" strokeWidth="1" />
            <polygon points={toPolyline(data.b, data.maxBin, W, H)} fill="rgba(59,130,246,0.28)" stroke="rgba(96,165,250,0.75)" strokeWidth="1" />
            <polygon points={toPolyline(data.luma, data.maxBin, W, H)} fill="rgba(226,232,240,0.16)" stroke="rgba(226,232,240,0.85)" strokeWidth="1" />
          </svg>
        ) : (
          <div className="flex h-[84px] items-center justify-center text-[11px] text-[#6E7688]">
            …
          </div>
        )}
      </div>

      {data && (
        <div className="mt-2 grid grid-cols-3 gap-2 text-[10.5px] font-mono tabular-nums text-[#A0A8BA]">
          <div>
            <div className="font-sans text-[#777E90]">{t.viewer.histMeanLuma}</div>
            <div className="text-[#E2E6F0]">{data.meanLuma.toFixed(0)} / 255</div>
          </div>
          <div>
            <div className="font-sans text-[#777E90]">{t.viewer.histShadowClip}</div>
            <div className={data.shadowClipPct > 5 ? 'text-amber-300' : 'text-[#C8CEDB]'}>
              {data.shadowClipPct.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="font-sans text-[#777E90]">{t.viewer.histHighlightClip}</div>
            <div className={data.highlightClipPct > 5 ? 'text-amber-300' : 'text-[#C8CEDB]'}>
              {data.highlightClipPct.toFixed(1)}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
