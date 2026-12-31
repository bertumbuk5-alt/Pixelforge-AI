import type { BenchmarkRecord, ExecutionMode } from '../types/app';

export interface EtaEstimate {
  available: boolean;
  estimatedMs: number | null;
  lowMs: number | null;
  highMs: number | null;
  sampleCount: number;
  providerBasis: string | null;
  exactModelMatch: boolean;
}

/**
 * Computes an honest local processing ETA derived exclusively from real saved
 * BenchmarkRecord entries on this device. Returns available=false when no
 * benchmark exists yet (never invents synthetic timing numbers).
 */
export function estimateDurationFromBenchmarks(opts: {
  benchmarks: BenchmarkRecord[];
  modelId: string;
  inputWidth: number;
  inputHeight: number;
  targetScale: number;
  executionMode: ExecutionMode;
}): EtaEstimate {
  const { benchmarks, modelId, inputWidth, inputHeight, targetScale, executionMode } = opts;
  if (!benchmarks || benchmarks.length === 0 || inputWidth <= 0 || inputHeight <= 0) {
    return {
      available: false,
      estimatedMs: null,
      lowMs: null,
      highMs: null,
      sampleCount: 0,
      providerBasis: null,
      exactModelMatch: false,
    };
  }

  const desiredProvider =
    executionMode === 'gpu' ? 'webgpu' : executionMode === 'cpu' ? 'wasm' : null;

  const modelMatches = benchmarks.filter(
    (b) =>
      b.modelId === modelId &&
      b.inferenceMs > 0 &&
      b.inputWidth > 0 &&
      b.inputHeight > 0 &&
      (!desiredProvider || b.executionProviderUsed === desiredProvider)
  );

  const exactModelMatch = modelMatches.length > 0;
  const pool = exactModelMatch
    ? modelMatches
    : benchmarks.filter(
        (b) =>
          b.inferenceMs > 0 &&
          b.inputWidth > 0 &&
          b.inputHeight > 0 &&
          (!desiredProvider || b.executionProviderUsed === desiredProvider)
      );

  if (pool.length === 0) {
    return {
      available: false,
      estimatedMs: null,
      lowMs: null,
      highMs: null,
      sampleCount: 0,
      providerBasis: null,
      exactModelMatch: false,
    };
  }

  // Scale proportionally by input pixel area and mild factor for target scale vs benchmark scale
  const inputPixels = inputWidth * inputHeight;
  const samplesMs: number[] = pool.map((b) => {
    const benchInPixels = Math.max(1, b.inputWidth * b.inputHeight);
    const scaleRatio = b.scaleFactor > 0 ? targetScale / b.scaleFactor : 1;
    const areaRatio = inputPixels / benchInPixels;
    // Two-stage 8× does extra pass work
    const stageFactor = targetScale >= 8 && b.scaleFactor <= 4 ? 2.6 : Math.max(0.6, scaleRatio * 0.5 + 0.5);
    return b.inferenceMs * areaRatio * stageFactor;
  });

  const avgMs = samplesMs.reduce((a, b) => a + b, 0) / samplesMs.length;
  const spread = exactModelMatch ? 0.2 : 0.35;
  const providerBasis = Array.from(
    new Set(pool.map((b) => b.executionProviderUsed.toUpperCase()))
  ).join('/');

  return {
    available: true,
    estimatedMs: Math.round(avgMs),
    lowMs: Math.round(avgMs * (1 - spread)),
    highMs: Math.round(avgMs * (1 + spread)),
    sampleCount: pool.length,
    providerBasis,
    exactModelMatch,
  };
}
