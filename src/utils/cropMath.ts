export interface NormalizedCropRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export interface PixelCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function clampCropRect(rect: NormalizedCropRect): NormalizedCropRect {
  const minSize = 0.05;
  const width = Math.max(minSize, Math.min(1, rect.width));
  const height = Math.max(minSize, Math.min(1, rect.height));
  const x = Math.max(0, Math.min(1 - width, rect.x));
  const y = Math.max(0, Math.min(1 - height, rect.y));
  return { x, y, width, height };
}

export function computePresetCrop(
  preset: 'full' | 'center50' | 'square',
  imageWidth: number,
  imageHeight: number
): NormalizedCropRect {
  if (preset === 'full') {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  if (preset === 'center50') {
    return { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
  }
  // Centered 1:1 square
  if (imageWidth <= 0 || imageHeight <= 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  if (imageWidth >= imageHeight) {
    const w = imageHeight / imageWidth;
    return clampCropRect({ x: (1 - w) / 2, y: 0, width: w, height: 1 });
  }
  const h = imageWidth / imageHeight;
  return clampCropRect({ x: 0, y: (1 - h) / 2, width: 1, height: h });
}

export function toPixelCropRect(
  norm: NormalizedCropRect,
  imageWidth: number,
  imageHeight: number
): PixelCropRect {
  const c = clampCropRect(norm);
  const x = Math.max(0, Math.min(imageWidth - 1, Math.round(c.x * imageWidth)));
  const y = Math.max(0, Math.min(imageHeight - 1, Math.round(c.y * imageHeight)));
  const width = Math.max(1, Math.min(imageWidth - x, Math.round(c.width * imageWidth)));
  const height = Math.max(1, Math.min(imageHeight - y, Math.round(c.height * imageHeight)));
  return { x, y, width, height };
}
