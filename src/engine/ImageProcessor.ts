/**
 * Image preprocessing and postprocessing utilities for Real-ESRGAN ONNX models.
 * Handles NCHW float32 [0..1] RGB tensor conversion, alpha channel preservation,
 * and high-quality canvas resizing (for target 2x on 4x model or final 8x output).
 */
export function imageDataToNCHWFloat32(
  data: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const planeSize = width * height;
  const tensorData = new Float32Array(3 * planeSize);
  const gOffset = planeSize;
  const bOffset = planeSize * 2;
  const inv255 = 1 / 255;

  for (let i = 0; i < planeSize; i++) {
    const p = i * 4;
    tensorData[i] = data[p] * inv255;
    tensorData[gOffset + i] = data[p + 1] * inv255;
    tensorData[bOffset + i] = data[p + 2] * inv255;
  }

  return tensorData;
}

export function nchwFloat32ToRgba(
  tensorData: Float32Array,
  width: number,
  height: number
): Uint8ClampedArray {
  const planeSize = width * height;
  const rgba = new Uint8ClampedArray(planeSize * 4);
  const gOffset = planeSize;
  const bOffset = planeSize * 2;

  for (let i = 0; i < planeSize; i++) {
    const p = i * 4;
    const r = tensorData[i];
    const g = tensorData[gOffset + i];
    const b = tensorData[bOffset + i];
    rgba[p] = r <= 0 ? 0 : r >= 1 ? 255 : Math.round(r * 255);
    rgba[p + 1] = g <= 0 ? 0 : g >= 1 ? 255 : Math.round(g * 255);
    rgba[p + 2] = b <= 0 ? 0 : b >= 1 ? 255 : Math.round(b * 255);
    rgba[p + 3] = 255;
  }

  return rgba;
}

export function createWorkCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function decodeImageFileToImageData(file: File | Blob): Promise<{
  imageData: ImageData;
  width: number;
  height: number;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = createWorkCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      return { imageData, width: bitmap.width, height: bitmap.height };
    } finally {
      bitmap.close();
    }
  }

  // Fallback for browsers without createImageBitmap
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image file.'));
      el.src = url;
    });
    const canvas = createWorkCanvas(img.naturalWidth, img.naturalHeight);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight);
    return { imageData, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function resizeImageDataHighQuality(
  source: ImageData,
  targetWidth: number,
  targetHeight: number
): ImageData {
  if (source.width === targetWidth && source.height === targetHeight) {
    return source;
  }
  const srcCanvas = createWorkCanvas(source.width, source.height);
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) throw new Error('Unable to acquire source canvas context.');
  srcCtx.putImageData(source, 0, 0);

  const dstCanvas = createWorkCanvas(targetWidth, targetHeight);
  const dstCtx = dstCanvas.getContext('2d', { willReadFrequently: true });
  if (!dstCtx) throw new Error('Unable to acquire destination canvas context.');
  dstCtx.imageSmoothingEnabled = true;
  dstCtx.imageSmoothingQuality = 'high';
  dstCtx.drawImage(srcCanvas, 0, 0, targetWidth, targetHeight);

  return dstCtx.getImageData(0, 0, targetWidth, targetHeight);
}

export function applyPreservedAlpha(
  targetRgba: Uint8ClampedArray,
  originalSource: ImageData,
  targetWidth: number,
  targetHeight: number
): void {
  const alphaCanvas = createWorkCanvas(originalSource.width, originalSource.height);
  const aCtx = alphaCanvas.getContext('2d');
  if (!aCtx) return;
  aCtx.putImageData(originalSource, 0, 0);

  const scaledCanvas = createWorkCanvas(targetWidth, targetHeight);
  const sCtx = scaledCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx) return;
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  sCtx.drawImage(alphaCanvas, 0, 0, targetWidth, targetHeight);
  const scaled = sCtx.getImageData(0, 0, targetWidth, targetHeight).data;

  for (let i = 3; i < targetRgba.length; i += 4) {
    targetRgba[i] = scaled[i];
  }
}

export async function imageDataToBlob(
  imageData: ImageData,
  mimeType: string,
  quality = 0.92
): Promise<Blob> {
  const canvas = createWorkCanvas(imageData.width, imageData.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to acquire canvas context for encoding.');
  ctx.putImageData(imageData, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode output image as ${mimeType}.`));
          return;
        }
        resolve(blob);
      },
      mimeType,
      mimeType === 'image/png' ? undefined : quality
    );
  });
}
