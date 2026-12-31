import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateModelVerification } from './modelVerification';
import { MODEL_REGISTRY } from '../models/modelRegistry';

test('evaluateModelVerification marks unconfigured model as unsupported', () => {
  const unconfigured = MODEL_REGISTRY.find((m) => m.configStatus === 'unconfigured')!;
  const report = evaluateModelVerification(unconfigured, null);
  assert.equal(report.status, 'unsupported');
  assert.equal(report.canDownload, false);
  assert.equal(report.canExecute, false);
});

test('evaluateModelVerification marks checksum mismatch as blocked from execution', () => {
  const verified = MODEL_REGISTRY[0];
  const report = evaluateModelVerification(verified, {
    modelId: verified.id,
    displayName: verified.displayName,
    version: verified.version,
    fileName: verified.fileName ?? 'test.onnx',
    sizeBytes: 1000,
    sha256Actual: 'badhash',
    sha256Expected: verified.sha256,
    checksumVerified: false,
    nativeUpscaleFactor: 4,
    supportsTwoStage8x: true,
    supportedProviders: ['webgpu', 'wasm'],
    isLocalImport: false,
    license: verified.license,
    downloadedAt: 100,
    lastLoadedAt: null,
  });
  assert.equal(report.status, 'checksum-failed');
  assert.equal(report.canExecute, false);
});

test('evaluateModelVerification marks verified stored model executable', () => {
  const verified = MODEL_REGISTRY[0];
  const report = evaluateModelVerification(verified, {
    modelId: verified.id,
    displayName: verified.displayName,
    version: verified.version,
    fileName: verified.fileName ?? 'test.onnx',
    sizeBytes: 66_900_000,
    sha256Actual: verified.sha256!,
    sha256Expected: verified.sha256,
    checksumVerified: true,
    nativeUpscaleFactor: 4,
    supportsTwoStage8x: true,
    supportedProviders: ['webgpu', 'wasm'],
    isLocalImport: false,
    license: verified.license,
    downloadedAt: 100,
    lastLoadedAt: null,
  });
  assert.equal(report.status, 'verified');
  assert.equal(report.canExecute, true);
});
