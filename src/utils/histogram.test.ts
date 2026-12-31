import test from 'node:test';
import assert from 'node:assert/strict';
import { computeHistogram } from './histogram';

test('computeHistogram calculates accurate R/G/B/luma bins and ignores transparent pixels', () => {
  // 4 pixels: pure black (opaque), pure white (opaque), pure red (opaque), transparent blue
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 255,
    255, 255, 255, 255,
    255, 0, 0, 255,
    0, 0, 255, 0,
  ]);
  const h = computeHistogram(rgba);
  assert.equal(h.pixelCount, 3);
  assert.equal(h.r[0], 1);
  assert.equal(h.r[255], 2);
  assert.equal(h.b[255], 1); // transparent blue ignored
  assert.equal(h.shadowClipPct.toFixed(1), '33.3');
  assert.equal(h.highlightClipPct.toFixed(1), '33.3');
  assert.ok(h.meanLuma > 90 && h.meanLuma < 110);
});

test('computeHistogram handles empty array safely', () => {
  const h = computeHistogram(new Uint8ClampedArray([]));
  assert.equal(h.pixelCount, 0);
  assert.equal(h.meanLuma, 0);
  assert.equal(h.shadowClipPct, 0);
  assert.equal(h.highlightClipPct, 0);
});
