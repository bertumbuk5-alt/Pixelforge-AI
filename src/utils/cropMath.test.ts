import test from 'node:test';
import assert from 'node:assert/strict';
import { clampCropRect, computePresetCrop, toPixelCropRect } from './cropMath';

test('clampCropRect keeps rectangle within [0,1] bounds', () => {
  assert.deepEqual(clampCropRect({ x: 0.8, y: 0.9, width: 0.5, height: 0.5 }), {
    x: 0.5,
    y: 0.5,
    width: 0.5,
    height: 0.5,
  });
  assert.deepEqual(clampCropRect({ x: -0.2, y: -0.1, width: 0.01, height: 0.01 }), {
    x: 0,
    y: 0,
    width: 0.05,
    height: 0.05,
  });
});

test('computePresetCrop computes centered square correctly on landscape and portrait', () => {
  const landscape = computePresetCrop('square', 1000, 500);
  assert.equal(landscape.width, 0.5);
  assert.equal(landscape.x, 0.25);
  assert.equal(landscape.height, 1);

  const portrait = computePresetCrop('square', 500, 1000);
  assert.equal(portrait.height, 0.5);
  assert.equal(portrait.y, 0.25);
  assert.equal(portrait.width, 1);
});

test('toPixelCropRect maps normalized rect cleanly to exact pixel dimensions', () => {
  assert.deepEqual(toPixelCropRect({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }, 800, 600), {
    x: 200,
    y: 150,
    width: 400,
    height: 300,
  });
});
