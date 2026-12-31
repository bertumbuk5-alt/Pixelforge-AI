export function formatBytes(bytes: number | null | undefined, approx = false): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return 'Unknown';
  }
  const prefix = approx ? '~' : '';
  if (bytes === 0) return `${prefix}0 B`;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  const formatted = exp === 0 ? value.toString() : value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2);
  return `${prefix}${formatted} ${units[exp]}`;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return '—';
  }
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)} s`;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

export function formatMegapixels(width: number, height: number): string {
  const mp = (width * height) / 1_000_000;
  if (mp < 0.1) return `${(width * height).toLocaleString()} px`;
  return `${mp.toFixed(mp >= 10 ? 1 : 2)} MP`;
}

export function formatDimensions(width: number, height: number): string {
  return `${Math.round(width).toLocaleString()} × ${Math.round(height).toLocaleString()} px`;
}

export function truncateHash(hash: string | null | undefined, head = 10, tail = 8): string {
  if (!hash) return 'Not configured';
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function estimateExportSizeRange(
  width: number,
  height: number,
  mimeType: string,
  quality: number
): { minBytes: number; maxBytes: number; rawRgbaBytes: number } {
  const pixels = Math.max(1, width * height);
  const rawRgbaBytes = pixels * 4;
  if (mimeType === 'image/png') {
    return {
      minBytes: Math.round(rawRgbaBytes * 0.18),
      maxBytes: Math.round(rawRgbaBytes * 0.72),
      rawRgbaBytes,
    };
  }
  if (mimeType === 'image/jpeg') {
    const factor = 0.03 + Math.pow(quality, 2.2) * 0.18;
    return {
      minBytes: Math.round(rawRgbaBytes * factor * 0.55),
      maxBytes: Math.round(rawRgbaBytes * factor * 1.35),
      rawRgbaBytes,
    };
  }
  // WebP
  const factor = 0.02 + Math.pow(quality, 2.1) * 0.13;
  return {
    minBytes: Math.round(rawRgbaBytes * factor * 0.5),
    maxBytes: Math.round(rawRgbaBytes * factor * 1.3),
    rawRgbaBytes,
  };
}

export function getExportExtension(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    default:
      return 'png';
  }
}

export function buildEnhancedFilename(
  originalName: string,
  scaleFactor: number,
  mimeType: string
): string {
  const dotIdx = originalName.lastIndexOf('.');
  const base = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const sanitized = base.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  return `${sanitized}-pixelforge-${scaleFactor}x.${getExportExtension(mimeType)}`;
}
