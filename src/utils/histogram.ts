export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxBin: number;
  pixelCount: number;
  meanLuma: number;
  shadowClipPct: number; // % of pixels with luma <= 2
  highlightClipPct: number; // % of pixels with luma >= 253
}

/**
 * Computes exact 256-bin R, G, B, and Rec.709 luminance histograms from RGBA pixel data.
 */
export function computeHistogram(rgba: Uint8ClampedArray): HistogramData {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const luma = new Uint32Array(256);

  let pixelCount = 0;
  let sumLuma = 0;
  let shadowClip = 0;
  let highlightClip = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    // Ignore fully transparent pixels so transparent icons don't skew shadows
    if (rgba[i + 3] < 8) continue;
    const rv = rgba[i];
    const gv = rgba[i + 1];
    const bv = rgba[i + 2];
    const lv = Math.max(0, Math.min(255, Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv)));

    r[rv]++;
    g[gv]++;
    b[bv]++;
    luma[lv]++;

    pixelCount++;
    sumLuma += lv;
    if (lv <= 2) shadowClip++;
    if (lv >= 253) highlightClip++;
  }

  let maxBin = 1;
  for (let i = 0; i < 256; i++) {
    if (r[i] > maxBin) maxBin = r[i];
    if (g[i] > maxBin) maxBin = g[i];
    if (b[i] > maxBin) maxBin = b[i];
    if (luma[i] > maxBin) maxBin = luma[i];
  }

  return {
    r,
    g,
    b,
    luma,
    maxBin,
    pixelCount,
    meanLuma: pixelCount > 0 ? sumLuma / pixelCount : 0,
    shadowClipPct: pixelCount > 0 ? (shadowClip / pixelCount) * 100 : 0,
    highlightClipPct: pixelCount > 0 ? (highlightClip / pixelCount) * 100 : 0,
  };
}
