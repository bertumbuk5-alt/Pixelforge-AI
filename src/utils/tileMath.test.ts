import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTilePlan,
  clampTileSize,
  computeFeatherWeight,
  planUpscalePipeline,
  assessMemorySafety,
  getRecommendedTileSize,
} from './tileMath';

test('single tile when image fits inside tile size', () => {
  const plan = buildTilePlan(128, 96, 256, 16);
  assert.equal(plan.rows, 1);
  assert.equal(plan.cols, 1);
  assert.equal(plan.tiles.length, 1);
  const t = plan.tiles[0];
  assert.equal(t.coreX, 0);
  assert.equal(t.coreY, 0);
  assert.equal(t.coreW, 128);
  assert.equal(t.coreH, 96);
  assert.equal(t.inputW, 128);
  assert.equal(t.inputH, 96);
  assert.equal(t.padLeft, 0);
  assert.equal(t.padRight, 0);
});

test('multi-tile plan covers entire image without gaps or exceeding bounds', () => {
  const width = 533;
  const height = 417;
  const plan = buildTilePlan(width, height, 192, 16);
  assert.ok(plan.cols >= 3);
  assert.ok(plan.rows >= 2);
  // Every pixel coordinate in the image must belong to at least one core tile
  for (let y = 0; y < height; y += 17) {
    for (let x = 0; x < width; x += 19) {
      const covered = plan.tiles.some(
        (t) => x >= t.coreX && x < t.coreX + t.coreW && y >= t.coreY && y < t.coreY + t.coreH
      );
      assert.equal(covered, true, `Pixel (${x},${y}) must be covered`);
    }
  }
  for (const t of plan.tiles) {
    assert.ok(t.inputX >= 0 && t.inputY >= 0);
    assert.ok(t.inputX + t.inputW <= width);
    assert.ok(t.inputY + t.inputH <= height);
    assert.equal(t.coreX - t.inputX, t.padLeft);
    assert.equal(t.coreY - t.inputY, t.padTop);
  }
});

test('feather weight ramps smoothly near faded edges and stays 1 in center', () => {
  const center = computeFeatherWeight(50, 50, 100, 100, 16, 16, 16, 16);
  assert.equal(center, 1);
  const edge = computeFeatherWeight(0, 50, 100, 100, 16, 16, 16, 16);
  assert.ok(edge > 0 && edge < 0.1);
  const outerNonFaded = computeFeatherWeight(0, 0, 100, 100, 0, 0, 16, 16);
  assert.equal(outerNonFaded, 1);
});

test('upscale pipeline handles native, downsample, and gated two-stage 8x', () => {
  const native4x = planUpscalePipeline({
    inputWidth: 200,
    inputHeight: 150,
    targetScale: 4,
    modelNativeScale: 4,
    supportsTwoStage8x: true,
    enableTwoStage8x: false,
  });
  assert.equal(native4x.stages.length, 1);
  assert.equal(native4x.finalWidth, 800);
  assert.equal(native4x.requiresDownsample, false);
  assert.equal(native4x.warning, null);

  const down2x = planUpscalePipeline({
    inputWidth: 200,
    inputHeight: 150,
    targetScale: 2,
    modelNativeScale: 4,
    supportsTwoStage8x: true,
    enableTwoStage8x: false,
  });
  assert.equal(down2x.stages.length, 1);
  assert.equal(down2x.requiresDownsample, true);
  assert.equal(down2x.finalWidth, 400);

  const twoStageDisabled = planUpscalePipeline({
    inputWidth: 200,
    inputHeight: 150,
    targetScale: 8,
    modelNativeScale: 4,
    supportsTwoStage8x: true,
    enableTwoStage8x: false,
  });
  assert.equal(twoStageDisabled.requiresTwoStage, true);
  assert.ok(twoStageDisabled.warning?.includes('two sequential 4× passes'));

  const twoStageEnabled = planUpscalePipeline({
    inputWidth: 200,
    inputHeight: 150,
    targetScale: 8,
    modelNativeScale: 4,
    supportsTwoStage8x: true,
    enableTwoStage8x: true,
  });
  assert.equal(twoStageEnabled.stages.length, 2);
  assert.equal(twoStageEnabled.requiresDownsample, true);
});

test('memory safety assessment flags excessive resolutions honestly', () => {
  const ok = assessMemorySafety({
    inputWidth: 800,
    inputHeight: 600,
    targetScale: 4,
    maxInputMegapixels: 16,
    maxOutputPixels: 64_000_000,
    isMobile: false,
  });
  assert.equal(ok.safe, true);
  assert.equal(ok.level, 'ok');

  const exceeded = assessMemorySafety({
    inputWidth: 4000,
    inputHeight: 3000,
    targetScale: 8,
    maxInputMegapixels: 16,
    maxOutputPixels: 64_000_000,
    isMobile: false,
  });
  assert.equal(exceeded.safe, false);
  assert.equal(exceeded.level, 'exceeded');
  assert.ok(exceeded.messages.length >= 1);
});

test('recommended tile sizes stay conservative on mobile and WASM', () => {
  assert.equal(clampTileSize(10), 64);
  assert.equal(clampTileSize(999), 512);
  assert.equal(
    getRecommendedTileSize({ isMobile: true, hasWebGpu: false, deviceMemoryGB: 4, provider: 'wasm' }),
    128
  );
  assert.equal(
    getRecommendedTileSize({ isMobile: false, hasWebGpu: true, deviceMemoryGB: 16, provider: 'webgpu' }),
    320
  );
});
