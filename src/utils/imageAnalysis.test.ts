import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRgbaSample, formatAspectRatioLabel } from './imageAnalysis';

test('formatAspectRatioLabel formats common ratios cleanly', () => {
  assert.equal(formatAspectRatioLabel(1920, 1080), '16:9');
  assert.equal(formatAspectRatioLabel(1024, 1024), '1:1');
  assert.equal(formatAspectRatioLabel(1200, 900), '4:3');
});

test('analyzeRgbaSample detects flat image as soft with low noise', () => {
  const w = 16;
  const h = 16;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 128;
    rgba[i * 4 + 1] = 128;
    rgba[i * 4 + 2] = 128;
    rgba[i * 4 + 3] = 255;
  }
  const res = analyzeRgbaSample({
    rgba,
    sampleWidth: w,
    sampleHeight: h,
    originalWidth: 640,
    originalHeight: 480,
    hasAlpha: false,
  });
  assert.equal(res.blurLabel, 'soft');
  assert.equal(res.noiseLabel, 'low');
  assert.equal(res.resolutionTier, 'small');
  assert.equal(res.recommendedScale, 4);
});

test('analyzeRgbaSample detects checkerboard high-frequency pattern as sharp and high noise variance', () => {
  const w = 16;
  const h = 16;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const val = (x + y) % 2 === 0 ? 255 : 0;
      const idx = (y * w + x) * 4;
      rgba[idx] = val;
      rgba[idx + 1] = val;
      rgba[idx + 2] = val;
      rgba[idx + 3] = 255;
    }
  }
  const res = analyzeRgbaSample({
    rgba,
    sampleWidth: w,
    sampleHeight: h,
    originalWidth: 1000,
    originalHeight: 1000,
    hasAlpha: false,
  });
  assert.equal(res.blurLabel, 'sharp');
  assert.equal(res.noiseLabel, 'high');
  assert.equal(res.recommendedScale, 2);
});
