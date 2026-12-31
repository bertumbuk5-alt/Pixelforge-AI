export interface TileRect {
  index: number;
  row: number;
  col: number;
  /** Output core region inside the original image (without overlap padding) */
  coreX: number;
  coreY: number;
  coreW: number;
  coreH: number;
  /** Input region read from the original image (with overlap padding, clamped to image bounds) */
  inputX: number;
  inputY: number;
  inputW: number;
  inputH: number;
  /** Offset of the core inside the input tile */
  padLeft: number;
  padTop: number;
  padRight: number;
  padBottom: number;
}

export interface TilePlan {
  imageWidth: number;
  imageHeight: number;
  tileSize: number;
  overlap: number;
  rows: number;
  cols: number;
  tiles: TileRect[];
}

export function clampTileSize(requestedSize: number): number {
  const safe = Math.round(requestedSize / 16) * 16;
  return Math.max(64, Math.min(512, safe));
}

export function getRecommendedTileSize(opts: {
  isMobile: boolean;
  hasWebGpu: boolean;
  deviceMemoryGB: number | null;
  provider: 'webgpu' | 'wasm';
}): number {
  if (opts.provider === 'wasm') {
    if (opts.isMobile) return 128;
    if (opts.deviceMemoryGB !== null && opts.deviceMemoryGB <= 4) return 128;
    return 192;
  }
  if (opts.isMobile) {
    return opts.hasWebGpu ? 160 : 128;
  }
  if (opts.deviceMemoryGB !== null && opts.deviceMemoryGB >= 16) {
    return 320;
  }
  if (opts.deviceMemoryGB !== null && opts.deviceMemoryGB <= 4) {
    return 192;
  }
  return 256;
}

export function buildTilePlan(
  imageWidth: number,
  imageHeight: number,
  tileSize: number,
  overlap: number
): TilePlan {
  if (imageWidth <= 0 || imageHeight <= 0) {
    throw new Error('Image dimensions must be positive integers.');
  }
  const safeTile = Math.max(32, Math.floor(tileSize));
  const safeOverlap = Math.max(0, Math.min(Math.floor(overlap), Math.floor(safeTile / 3)));

  // Step size advances by core tile area leaving overlap border on internal edges
  const stride = Math.max(16, safeTile - safeOverlap * 2);

  const cols = imageWidth <= safeTile ? 1 : Math.ceil((imageWidth - safeOverlap * 2) / stride);
  const rows = imageHeight <= safeTile ? 1 : Math.ceil((imageHeight - safeOverlap * 2) / stride);

  const tiles: TileRect[] = [];
  let index = 0;

  for (let row = 0; row < rows; row++) {
    const coreY = row * stride + (row === 0 ? 0 : safeOverlap);
    const coreEndY = row === rows - 1 ? imageHeight : Math.min(imageHeight, (row + 1) * stride + safeOverlap);
    const coreH = Math.max(1, coreEndY - coreY);

    const inputY = Math.max(0, coreY - safeOverlap);
    const inputEndY = Math.min(imageHeight, coreEndY + safeOverlap);
    const inputH = inputEndY - inputY;

    for (let col = 0; col < cols; col++) {
      const coreX = col * stride + (col === 0 ? 0 : safeOverlap);
      const coreEndX = col === cols - 1 ? imageWidth : Math.min(imageWidth, (col + 1) * stride + safeOverlap);
      const coreW = Math.max(1, coreEndX - coreX);

      const inputX = Math.max(0, coreX - safeOverlap);
      const inputEndX = Math.min(imageWidth, coreEndX + safeOverlap);
      const inputW = inputEndX - inputX;

      tiles.push({
        index: index++,
        row,
        col,
        coreX,
        coreY,
        coreW,
        coreH,
        inputX,
        inputY,
        inputW,
        inputH,
        padLeft: coreX - inputX,
        padTop: coreY - inputY,
        padRight: inputEndX - coreEndX,
        padBottom: inputEndY - coreEndY,
      });
    }
  }

  return {
    imageWidth,
    imageHeight,
    tileSize: safeTile,
    overlap: safeOverlap,
    rows,
    cols,
    tiles,
  };
}

/**
 * Computes a linear ramp feather weight (0..1) for overlapping edges so adjacent
 * tiles blend seamlessly without hard boundaries.
 */
export function computeFeatherWeight(
  x: number,
  y: number,
  width: number,
  height: number,
  fadeLeft: number,
  fadeTop: number,
  fadeRight: number,
  fadeBottom: number
): number {
  let wx = 1;
  if (fadeLeft > 0 && x < fadeLeft) {
    wx = Math.min(wx, (x + 0.5) / fadeLeft);
  }
  if (fadeRight > 0 && x >= width - fadeRight) {
    wx = Math.min(wx, (width - x - 0.5) / fadeRight);
  }

  let wy = 1;
  if (fadeTop > 0 && y < fadeTop) {
    wy = Math.min(wy, (y + 0.5) / fadeTop);
  }
  if (fadeBottom > 0 && y >= height - fadeBottom) {
    wy = Math.min(wy, (height - y - 0.5) / fadeBottom);
  }

  return Math.max(0.001, Math.min(1, wx * wy));
}

export interface PipelinePlan {
  targetScale: 2 | 4 | 8;
  stages: Array<{ scale: number; note: string }>;
  finalWidth: number;
  finalHeight: number;
  requiresDownsample: boolean;
  requiresTwoStage: boolean;
  warning: string | null;
}

export function planUpscalePipeline(opts: {
  inputWidth: number;
  inputHeight: number;
  targetScale: 2 | 4 | 8;
  modelNativeScale: 2 | 4;
  supportsTwoStage8x: boolean;
  enableTwoStage8x: boolean;
}): PipelinePlan {
  const { inputWidth, inputHeight, targetScale, modelNativeScale, supportsTwoStage8x, enableTwoStage8x } = opts;
  const finalWidth = Math.round(inputWidth * targetScale);
  const finalHeight = Math.round(inputHeight * targetScale);

  if (targetScale === modelNativeScale) {
    return {
      targetScale,
      stages: [{ scale: modelNativeScale, note: `Single-stage ${modelNativeScale}× AI inference` }],
      finalWidth,
      finalHeight,
      requiresDownsample: false,
      requiresTwoStage: false,
      warning: null,
    };
  }

  if (targetScale < modelNativeScale) {
    return {
      targetScale,
      stages: [
        { scale: modelNativeScale, note: `${modelNativeScale}× AI inference followed by high-quality downsample to ${targetScale}×` },
      ],
      finalWidth,
      finalHeight,
      requiresDownsample: true,
      requiresTwoStage: false,
      warning: `This model runs natively at ${modelNativeScale}× and downsamples the result cleanly to ${targetScale}×.`,
    };
  }

  // targetScale > modelNativeScale (e.g., 4x target on 2x model, or 8x target on 4x model)
  if (targetScale === 8 && modelNativeScale === 4) {
    if (!supportsTwoStage8x || !enableTwoStage8x) {
      return {
        targetScale,
        stages: [{ scale: 4, note: '4× AI inference (two-stage 8× disabled)' }],
        finalWidth,
        finalHeight,
        requiresDownsample: false,
        requiresTwoStage: true,
        warning:
          '8× requires two sequential 4× passes (16× intermediate area, then downsampled to 8×). Enable two-stage 8× in settings when your device has sufficient memory.',
      };
    }
    return {
      targetScale,
      stages: [
        { scale: 4, note: 'Stage 1: 4× AI super-resolution' },
        { scale: 4, note: 'Stage 2: 4× AI pass (downsampled to 8× final output)' },
      ],
      finalWidth,
      finalHeight,
      requiresDownsample: true,
      requiresTwoStage: true,
      warning:
        '8× output uses two sequential 4× inference passes. Higher pixel counts do not guarantee recovered original detail and require substantial memory.',
    };
  }

  if (targetScale === 4 && modelNativeScale === 2) {
    return {
      targetScale,
      stages: [
        { scale: 2, note: 'Stage 1: 2× AI inference' },
        { scale: 2, note: 'Stage 2: 2× AI inference' },
      ],
      finalWidth,
      finalHeight,
      requiresDownsample: false,
      requiresTwoStage: true,
      warning: 'Running 4× on a native 2× model performs two sequential 2× passes.',
    };
  }

  // 8x on 2x model (not recommended)
  return {
    targetScale,
    stages: [{ scale: 2, note: 'Native 2× model does not support validated 8× pipeline' }],
    finalWidth,
    finalHeight,
    requiresDownsample: false,
    requiresTwoStage: true,
    warning: '8× output is not supported with a 2× native model. Switch to a 4× model.',
  };
}

export interface MemorySafetyAssessment {
  safe: boolean;
  level: 'ok' | 'warning' | 'exceeded';
  inputMegapixels: number;
  outputPixels: number;
  estimatedWorkingRamBytes: number;
  messages: string[];
}

export function assessMemorySafety(opts: {
  inputWidth: number;
  inputHeight: number;
  targetScale: number;
  maxInputMegapixels: number;
  maxOutputPixels: number;
  isMobile: boolean;
}): MemorySafetyAssessment {
  const inputPixels = opts.inputWidth * opts.inputHeight;
  const inputMegapixels = inputPixels / 1_000_000;
  const outputWidth = Math.round(opts.inputWidth * opts.targetScale);
  const outputHeight = Math.round(opts.inputHeight * opts.targetScale);
  const outputPixels = outputWidth * outputHeight;
  // Rough lower-bound for RGBA source + RGBA output + float32 scratch accumulator
  const estimatedWorkingRamBytes = inputPixels * 4 + outputPixels * 4 + Math.min(outputPixels, 4_000_000) * 16;

  const messages: string[] = [];
  let level: 'ok' | 'warning' | 'exceeded' = 'ok';

  if (inputMegapixels > opts.maxInputMegapixels) {
    level = 'exceeded';
    messages.push(
      `Input image (${inputMegapixels.toFixed(1)} MP) exceeds your configured safe limit of ${opts.maxInputMegapixels} MP.`
    );
  }
  if (outputPixels > opts.maxOutputPixels) {
    level = 'exceeded';
    messages.push(
      `Target output (${outputWidth}×${outputHeight}, ${(outputPixels / 1_000_000).toFixed(1)} MP) exceeds the safe output ceiling of ${(opts.maxOutputPixels / 1_000_000).toFixed(0)} MP.`
    );
  }
  if (level === 'ok' && opts.isMobile && outputPixels > 16_000_000) {
    level = 'warning';
    messages.push('Large output on a mobile device may exhaust browser tab memory. Consider 2× or a smaller tile size.');
  } else if (level === 'ok' && outputPixels > 32_000_000) {
    level = 'warning';
    messages.push('Very large output resolution. Export encoding (PNG/WebP) and memory usage may be significant.');
  }

  return {
    safe: level !== 'exceeded',
    level,
    inputMegapixels,
    outputPixels,
    estimatedWorkingRamBytes,
    messages,
  };
}
