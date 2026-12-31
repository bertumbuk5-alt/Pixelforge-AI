import type { TileRect } from '../utils/tileMath';
import { computeFeatherWeight } from '../utils/tileMath';

export function extractTileImageData(
  source: ImageData,
  tile: TileRect
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(tile.inputW * tile.inputH * 4);
  const srcData = source.data;
  const srcStride = source.width * 4;
  const rowBytes = tile.inputW * 4;

  for (let y = 0; y < tile.inputH; y++) {
    const srcOffset = (tile.inputY + y) * srcStride + tile.inputX * 4;
    const dstOffset = y * rowBytes;
    out.set(srcData.subarray(srcOffset, srcOffset + rowBytes), dstOffset);
  }
  return out;
}

/**
 * Accumulator that blends overlapping upscaled tile borders using linear feather
 * ramps to avoid visible seams between tiles.
 */
export class TileAccumulator {
  readonly width: number;
  readonly height: number;
  private rgbSum: Float32Array;
  private weightSum: Float32Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    const pixels = width * height;
    this.rgbSum = new Float32Array(pixels * 3);
    this.weightSum = new Float32Array(pixels);
  }

  blendTile(
    tileTensorRgb: Float32Array,
    tile: TileRect,
    scale: number,
    overlap: number
  ): void {
    const tileInW = tile.inputW;
    const tileInH = tile.inputH;
    const upW = Math.round(tileInW * scale);
    const upH = Math.round(tileInH * scale);
    const dstX0 = Math.round(tile.inputX * scale);
    const dstY0 = Math.round(tile.inputY * scale);
    const planeSize = upW * upH;
    const gOffset = planeSize;
    const bOffset = planeSize * 2;

    const scaledOverlap = Math.round(overlap * scale);
    const fadeLeft = tile.padLeft > 0 ? scaledOverlap * 2 : 0;
    const fadeTop = tile.padTop > 0 ? scaledOverlap * 2 : 0;
    const fadeRight = tile.padRight > 0 ? scaledOverlap * 2 : 0;
    const fadeBottom = tile.padBottom > 0 ? scaledOverlap * 2 : 0;

    for (let ty = 0; ty < upH; ty++) {
      const gy = dstY0 + ty;
      if (gy < 0 || gy >= this.height) continue;

      for (let tx = 0; tx < upW; tx++) {
        const gx = dstX0 + tx;
        if (gx < 0 || gx >= this.width) continue;

        const w = computeFeatherWeight(
          tx,
          ty,
          upW,
          upH,
          fadeLeft,
          fadeTop,
          fadeRight,
          fadeBottom
        );

        const srcIdx = ty * upW + tx;
        const r = Math.max(0, Math.min(1, tileTensorRgb[srcIdx]));
        const g = Math.max(0, Math.min(1, tileTensorRgb[gOffset + srcIdx]));
        const b = Math.max(0, Math.min(1, tileTensorRgb[bOffset + srcIdx]));

        const dstPixel = gy * this.width + gx;
        const dstRgb = dstPixel * 3;
        this.rgbSum[dstRgb] += r * w;
        this.rgbSum[dstRgb + 1] += g * w;
        this.rgbSum[dstRgb + 2] += b * w;
        this.weightSum[dstPixel] += w;
      }
    }
  }

  finalizeToImageData(): ImageData {
    const pixels = this.width * this.height;
    const rgba = new Uint8ClampedArray(pixels * 4);
    for (let i = 0; i < pixels; i++) {
      const w = this.weightSum[i] > 0 ? this.weightSum[i] : 1;
      const src = i * 3;
      const dst = i * 4;
      rgba[dst] = Math.round(Math.max(0, Math.min(1, this.rgbSum[src] / w)) * 255);
      rgba[dst + 1] = Math.round(Math.max(0, Math.min(1, this.rgbSum[src + 1] / w)) * 255);
      rgba[dst + 2] = Math.round(Math.max(0, Math.min(1, this.rgbSum[src + 2] / w)) * 255);
      rgba[dst + 3] = 255;
    }
    return new ImageData(rgba, this.width, this.height);
  }

  dispose(): void {
    // Release large typed array references promptly for GC
    this.rgbSum = new Float32Array(0);
    this.weightSum = new Float32Array(0);
  }
}
