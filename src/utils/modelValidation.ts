import type { ModelDefinition } from '../models/modelTypes';

export function isModelDownloadable(model: ModelDefinition): boolean {
  return (
    model.configStatus === 'verified' &&
    typeof model.downloadUrl === 'string' &&
    model.downloadUrl.startsWith('https://') &&
    typeof model.sha256 === 'string' &&
    /^[a-fA-F0-9]{64}$/.test(model.sha256) &&
    model.browserVerified
  );
}

export function isValidSha256Hex(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[a-fA-F0-9]{64}$/.test(value.trim());
}

export function isValidOnnxFileExtension(filename: string): boolean {
  return filename.toLowerCase().endsWith('.onnx');
}

export function getModelUnavailableReason(model: ModelDefinition): string | null {
  if (model.configStatus === 'local') return null;
  if (model.configStatus === 'unconfigured' || !model.downloadUrl) {
    return 'Model source not configured';
  }
  if (!isValidSha256Hex(model.sha256)) {
    return 'Missing verified SHA-256 checksum';
  }
  if (!model.browserVerified) {
    return 'Browser compatibility not yet verified';
  }
  return null;
}
