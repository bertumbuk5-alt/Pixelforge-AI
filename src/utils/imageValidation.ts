export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export const SUPPORTED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

export function isSupportedImageFile(file: { name: string; type: string }): boolean {
  const mime = file.type.toLowerCase().trim();
  if ((SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) {
    return true;
  }
  // Some browsers omit MIME on drag-drop; check extension strictly
  const lowerName = file.name.toLowerCase();
  return SUPPORTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function detectImageMimeFromName(file: { name: string; type: string }): string {
  const mime = file.type.toLowerCase().trim();
  if (mime === 'image/jpg') return 'image/jpeg';
  if ((SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) return mime;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

export function checkHasAlphaPixels(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true;
  }
  return false;
}
