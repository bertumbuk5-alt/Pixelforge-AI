import type { EnhancementPresetId, ImageAnalysisResult } from '../types/app';

export interface PresetDefinition {
  id: EnhancementPresetId;
  label: string;
  summary: string;
  preferredScale: 2 | 4;
  tilePreference: 'auto' | 'conservative' | 'larger';
  note: string;
}

/**
 * Honest presets mapped strictly to pipeline routing (model scale selection & tiling safety).
 * Standard Real-ESRGAN ONNX exports use fixed weights with NO runtime denoise/sharpen tensors.
 * We never apply fake CSS filters or canvas unsharp masks pretending to be AI parameters.
 */
export const ENHANCEMENT_PRESETS: PresetDefinition[] = [
  {
    id: 'balanced',
    label: 'Balanced',
    summary: 'Uses device-recommended tile size and your selected model scale directly.',
    preferredScale: 4,
    tilePreference: 'auto',
    note: 'Pipeline strategy only — does not alter model weights.',
  },
  {
    id: 'natural',
    label: 'Natural',
    summary: 'Prefers 2× subtle enlargement when available to preserve original grain and lower memory.',
    preferredScale: 2,
    tilePreference: 'auto',
    note: 'Prefers a native 2× model when loaded; fixed weights otherwise.',
  },
  {
    id: 'detail-recovery',
    label: 'Detail Recovery',
    summary: 'Targets 4× reconstruction with conservative tiling overlap for small or soft sources.',
    preferredScale: 4,
    tilePreference: 'conservative',
    note: 'Uses fixed 4× RRDBNet weights with extra safety against memory pressure.',
  },
  {
    id: 'soft',
    label: 'Soft',
    summary: 'Avoids aggressive multi-stage enlargement on large or noisy inputs (prefers 2× single pass).',
    preferredScale: 2,
    tilePreference: 'conservative',
    note: 'Pipeline guard only — Real-ESRGAN ONNX has no adjustable blur/denoise slider.',
  },
];

export function formatAspectRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return 'Unknown';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(width), Math.round(height));
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 21 && rh <= 21) return `${rw}:${rh}`;
  const ratio = width / height;
  if (Math.abs(ratio - 16 / 9) < 0.04) return '≈ 16:9';
  if (Math.abs(ratio - 4 / 3) < 0.04) return '≈ 4:3';
  if (Math.abs(ratio - 3 / 2) < 0.04) return '≈ 3:2';
  if (Math.abs(ratio - 1) < 0.04) return '≈ 1:1';
  if (Math.abs(ratio - 9 / 16) < 0.04) return '≈ 9:16';
  return `${ratio.toFixed(2)}:1`;
}

/**
 * Pure heuristic image analyzer operating on a sampled RGBA pixel buffer.
 * Uses luminance Laplacian variance for blur estimation and high-frequency
 * neighbor residual MAD for noise estimation. Explicitly labeled as heuristic.
 */
export function analyzeRgbaSample(params: {
  rgba: Uint8ClampedArray | Uint8Array;
  sampleWidth: number;
  sampleHeight: number;
  originalWidth: number;
  originalHeight: number;
  hasAlpha: boolean;
}): ImageAnalysisResult {
  const { rgba, sampleWidth, sampleHeight, originalWidth, originalHeight, hasAlpha } = params;
  const count = sampleWidth * sampleHeight;
  const luma = new Float32Array(count);

  let sumLuma = 0;
  let minLuma = 255;
  let maxLuma = 0;

  for (let i = 0; i < count; i++) {
    const idx = i * 4;
    const y = 0.2126 * rgba[idx] + 0.7152 * rgba[idx + 1] + 0.0722 * rgba[idx + 2];
    luma[i] = y;
    sumLuma += y;
    if (y < minLuma) minLuma = y;
    if (y > maxLuma) maxLuma = y;
  }

  const meanLuminance = count > 0 ? sumLuma / count : 0;
  const dynamicRange = count > 0 ? maxLuma - minLuma : 0;

  // Laplacian variance (sharpness proxy) + high-frequency residual (noise proxy)
  let lapSum = 0;
  let lapSqSum = 0;
  let noiseSum = 0;
  let interiorCount = 0;

  if (sampleWidth >= 3 && sampleHeight >= 3) {
    for (let y = 1; y < sampleHeight - 1; y++) {
      const row = y * sampleWidth;
      for (let x = 1; x < sampleWidth - 1; x++) {
        const i = row + x;
        const c = luma[i];
        const l = luma[i - 1];
        const r = luma[i + 1];
        const t = luma[i - sampleWidth];
        const b = luma[i + sampleWidth];

        const lap = l + r + t + b - 4 * c;
        lapSum += lap;
        lapSqSum += lap * lap;

        // Simple 4-neighbor residual as an approximate noise floor indicator
        const avgNeighbors = (l + r + t + b) * 0.25;
        noiseSum += Math.abs(c - avgNeighbors);
        interiorCount++;
      }
    }
  }

  const lapMean = interiorCount > 0 ? lapSum / interiorCount : 0;
  const blurScore =
    interiorCount > 0 ? Math.max(0, lapSqSum / interiorCount - lapMean * lapMean) : 0;
  const noiseScore = interiorCount > 0 ? noiseSum / interiorCount : 0;

  const megapixels = (originalWidth * originalHeight) / 1_000_000;
  const resolutionTier: ImageAnalysisResult['resolutionTier'] =
    megapixels < 0.5
      ? 'small'
      : megapixels < 2.5
      ? 'standard'
      : megapixels < 8
      ? 'large'
      : 'very-large';

  const blurLabel: ImageAnalysisResult['blurLabel'] =
    blurScore < 120 ? 'soft' : blurScore < 500 ? 'moderate' : 'sharp';

  const noiseLabel: ImageAnalysisResult['noiseLabel'] =
    noiseScore < 3.5 ? 'low' : noiseScore < 9 ? 'moderate' : 'high';

  let recommendedScale: 2 | 4 = 4;
  let recommendedPreset: EnhancementPresetId = 'balanced';
  let recommendedStrategy = 'Use 4× Real-ESRGAN with automatic tiling.';

  if (resolutionTier === 'very-large' || resolutionTier === 'large') {
    recommendedScale = 2;
    recommendedPreset = noiseLabel === 'high' ? 'soft' : 'natural';
    recommendedStrategy =
      'Large source detected: prefer native 2× to keep output memory safe and preserve natural detail.';
  } else if (blurLabel === 'soft' && noiseLabel !== 'high') {
    recommendedScale = 4;
    recommendedPreset = 'detail-recovery';
    recommendedStrategy =
      'Source appears relatively soft with low noise: 4× Detail Recovery strategy is a good starting point.';
  } else if (noiseLabel === 'high') {
    recommendedScale = 2;
    recommendedPreset = 'soft';
    recommendedStrategy =
      'Elevated high-frequency variance detected: start with 2× Soft strategy to avoid amplifying grain at 4×.';
  } else if (resolutionTier === 'small') {
    recommendedScale = 4;
    recommendedPreset = 'detail-recovery';
    recommendedStrategy =
      'Small source image: 4× reconstruction provides substantial enlargement while staying light on memory.';
  } else {
    recommendedScale = 2;
    recommendedPreset = 'balanced';
    recommendedStrategy =
      'Balanced resolution and sharpness: 2× gives a fast, restrained lift or choose 4× for larger prints.';
  }

  return {
    width: originalWidth,
    height: originalHeight,
    megapixels,
    resolutionTier,
    aspectRatioLabel: formatAspectRatioLabel(originalWidth, originalHeight),
    hasAlpha,
    blurScore: Math.round(blurScore * 10) / 10,
    blurLabel,
    noiseScore: Math.round(noiseScore * 100) / 100,
    noiseLabel,
    meanLuminance: Math.round(meanLuminance),
    dynamicRange: Math.round(dynamicRange),
    recommendedScale,
    recommendedPreset,
    recommendedStrategy,
    caveat:
      'Local heuristic estimate from a downsampled pixel preview (not an AI classifier). Results can vary on flat illustrations or textured photos.',
  };
}
