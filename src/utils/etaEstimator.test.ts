import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateDurationFromBenchmarks } from './etaEstimator';
import type { BenchmarkRecord } from '../types/app';

const sampleBench: BenchmarkRecord = {
  id: 'b1',
  modelId: 'm-x4',
  modelName: 'Real-ESRGAN x4',
  imageLabel: 'pattern',
  inputWidth: 256,
  inputHeight: 256,
  outputWidth: 1024,
  outputHeight: 1024,
  scaleFactor: 4,
  tileSizeUsed: 128,
  tilesProcessed: 4,
  executionModeRequested: 'cpu',
  executionProviderUsed: 'wasm',
  modelLoadMs: 800,
  inferenceMs: 2000,
  totalMs: 2800,
  browserName: 'Chromium',
  platform: 'Linux',
  isMobile: false,
  hardwareConcurrency: 4,
  deviceMemoryGB: 8,
  webGpuAdapterName: null,
  timestamp: Date.now(),
};

test('estimateDurationFromBenchmarks returns unavailable when no benchmarks exist', () => {
  const est = estimateDurationFromBenchmarks({
    benchmarks: [],
    modelId: 'm-x4',
    inputWidth: 512,
    inputHeight: 512,
    targetScale: 4,
    executionMode: 'auto',
  });
  assert.equal(est.available, false);
  assert.equal(est.estimatedMs, null);
});

test('estimateDurationFromBenchmarks scales proportionally by input area and matches provider', () => {
  // 512x512 is 4x the input pixels of 256x256 -> ~8000ms
  const est = estimateDurationFromBenchmarks({
    benchmarks: [sampleBench],
    modelId: 'm-x4',
    inputWidth: 512,
    inputHeight: 512,
    targetScale: 4,
    executionMode: 'cpu',
  });
  assert.equal(est.available, true);
  assert.equal(est.exactModelMatch, true);
  assert.equal(est.providerBasis, 'WASM');
  assert.equal(est.estimatedMs, 8000);

  // GPU request has no GPU benchmark yet
  const gpuEst = estimateDurationFromBenchmarks({
    benchmarks: [sampleBench],
    modelId: 'm-x4',
    inputWidth: 512,
    inputHeight: 512,
    targetScale: 4,
    executionMode: 'gpu',
  });
  assert.equal(gpuEst.available, false);
});
