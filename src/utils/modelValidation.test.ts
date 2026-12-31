import test from 'node:test';
import assert from 'node:assert/strict';
import { MODEL_REGISTRY } from '../models/modelRegistry';
import {
  getModelUnavailableReason,
  isModelDownloadable,
  isValidOnnxFileExtension,
  isValidSha256Hex,
} from './modelValidation';
import { isSupportedImageFile, detectImageMimeFromName } from './imageValidation';
import { formatBytes, buildEnhancedFilename } from './formatters';

test('registry only enables downloads for verified models with HTTPS URL and valid SHA-256', () => {
  const verified = MODEL_REGISTRY.filter((m) => m.configStatus === 'verified');
  assert.ok(verified.length >= 2);
  for (const m of verified) {
    assert.equal(isModelDownloadable(m), true, `Expected ${m.id} to be downloadable`);
    assert.equal(getModelUnavailableReason(m), null);
    assert.ok(m.downloadUrl?.startsWith('https://'));
    assert.equal(isValidSha256Hex(m.sha256), true);
  }

  const unconfigured = MODEL_REGISTRY.find((m) => m.id === 'realesr-general-x4v3');
  assert.ok(unconfigured);
  assert.equal(isModelDownloadable(unconfigured), false);
  assert.equal(getModelUnavailableReason(unconfigured), 'Model source not configured');
});

test('image format validation supports JPG, JPEG, PNG, and WEBP only', () => {
  assert.equal(isSupportedImageFile({ name: 'photo.jpg', type: 'image/jpeg' }), true);
  assert.equal(isSupportedImageFile({ name: 'photo.JPEG', type: '' }), true);
  assert.equal(isSupportedImageFile({ name: 'art.png', type: 'image/png' }), true);
  assert.equal(isSupportedImageFile({ name: 'shot.webp', type: 'image/webp' }), true);
  assert.equal(isSupportedImageFile({ name: 'vector.svg', type: 'image/svg+xml' }), false);
  assert.equal(isSupportedImageFile({ name: 'doc.pdf', type: 'application/pdf' }), false);
  assert.equal(detectImageMimeFromName({ name: 'test.jpg', type: 'image/jpg' }), 'image/jpeg');
});

test('model extension validation and formatting helpers work accurately', () => {
  assert.equal(isValidOnnxFileExtension('RealESRGAN_x4plus.onnx'), true);
  assert.equal(isValidOnnxFileExtension('weights.pth'), false);
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024 * 1024 * 64, true), '~64.0 MB');
  assert.equal(buildEnhancedFilename('My Portrait Photo.png', 4, 'image/webp'), 'My-Portrait-Photo-pixelforge-4x.webp');
});
