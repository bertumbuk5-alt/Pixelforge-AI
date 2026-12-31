import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDeviceProfile } from './deviceProfile';
import type { BenchmarkRecord, HardwareInfo } from '../types/app';

function baseHw(overrides: Partial<HardwareInfo> = {}): HardwareInfo {
  return {
    webGpuAvailable: false,
    webGpuAdapterName: null,
    webGpuVendor: null,
    webGpuArchitecture: null,
    webGpuDescription: null,
    webGpuLimits: null,
    wasmAvailable: true,
    wasmSimdSupported: true,
    wasmThreadsSupported: false,
    crossOriginIsolated: false,
    hardwareConcurrency: 4,
    deviceMemoryGB: null,
    userAgent: 'Test',
    browserName: 'Test',
    platform: 'Test',
    isMobile: false,
    recommendedTileSize: 128,
    maxSafeInputMegapixels: 12,
    maxSafeOutputDimension: 8192,
    detectedAt: 0,
    ...overrides,
  };
}

test('computeDeviceProfile returns unknown when hardware is null', () => {
  const profile = computeDeviceProfile(null, []);
  assert.equal(profile.tier, 'unknown');
  assert.equal(profile.confidence, 'limited');
});

test('computeDeviceProfile returns unknown when WebGPU, deviceMemory, and benchmarks are all missing', () => {
  const profile = computeDeviceProfile(baseHw(), []);
  assert.equal(profile.tier, 'unknown');
});

test('computeDeviceProfile classifies strong WebGPU desktop with memory as high-performance', () => {
  const profile = computeDeviceProfile(
    baseHw({
      webGpuAvailable: true,
      webGpuAdapterName: 'Mock Desktop GPU',
      deviceMemoryGB: 8,
      hardwareConcurrency: 8,
      isMobile: false,
    }),
    []
  );
  assert.equal(profile.tier, 'high-performance');
  assert.equal(profile.recommendedTileSize, 256);
});

test('computeDeviceProfile incorporates real benchmark records for confidence and provider', () => {
  const bench: BenchmarkRecord = {
    id: 'b1',
    modelId: 'm1',
    modelName: 'Test Model',
    imageLabel: 'sample.png',
    inputWidth: 256,
    inputHeight: 256,
    outputWidth: 1024,
    outputHeight: 1024,
    scaleFactor: 4,
    tileSizeUsed: 128,
    tilesProcessed: 4,
    executionModeRequested: 'auto',
    executionProviderUsed: 'wasm',
    modelLoadMs: 800,
    inferenceMs: 12000,
    totalMs: 12800,
    browserName: 'Chrome',
    platform: 'Linux',
    isMobile: false,
    hardwareConcurrency: 4,
    deviceMemoryGB: 4,
    webGpuAdapterName: null,
    timestamp: 1000,
  };
  const profile = computeDeviceProfile(baseHw({ deviceMemoryGB: 4 }), [bench]);
  assert.equal(profile.benchmarkCount, 1);
  assert.equal(profile.fastestProviderObserved, 'wasm');
  assert.equal(profile.confidence, 'moderate');
});
