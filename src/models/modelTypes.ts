export type ModelProvider = 'webgpu' | 'wasm';

export type ModelConfigStatus = 'verified' | 'unconfigured' | 'local';

export interface TensorSpec {
  name?: string;
  layout: 'NCHW';
  dtype: 'float32';
  shape: string;
  valueRange: string;
}

export type ModelCategory =
  | 'general-photo'
  | 'subtle-upscale'
  | 'compact-fast'
  | 'anime'
  | 'denoise'
  | 'dejpeg'
  | 'face-restore'
  | 'custom-local';

export interface ModelDefinition {
  id: string;
  displayName: string;
  version: string;
  description: string;
  category: ModelCategory;
  configStatus: ModelConfigStatus;
  downloadUrl: string | null;
  sourcePageUrl: string | null;
  fileName: string | null;
  fileSizeBytes: number | null;
  fileSizeApprox: boolean;
  sha256: string | null;
  supportedProviders: ModelProvider[];
  nativeUpscaleFactor: 2 | 4;
  supportsTwoStage8x: boolean;
  inputSpec: TensorSpec;
  outputSpec: TensorSpec;
  license: string;
  licenseUrl: string | null;
  notes: string;
  strengths: string[];
  weaknesses: string[];
  idealUseCases: string[];
  speedCharacteristics: string;
  qualityCharacteristics: string;
  hardwareRequirements: string;
  compatibilityNotes: string;
  updateCheckNote: string;
  browserVerified: boolean;
  addedAt?: number;
}

export interface StoredModelRecord {
  modelId: string;
  displayName: string;
  version: string;
  fileName: string;
  sizeBytes: number;
  sha256Actual: string;
  sha256Expected: string | null;
  checksumVerified: boolean;
  nativeUpscaleFactor: 2 | 4;
  supportsTwoStage8x: boolean;
  supportedProviders: ModelProvider[];
  isLocalImport: boolean;
  category?: ModelCategory;
  license: string;
  downloadedAt: number;
  lastLoadedAt: number | null;
  blob: Blob;
}

export type DownloadStatus =
  | 'idle'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'saving'
  | 'completed'
  | 'cancelled'
  | 'error';

export interface DownloadProgress {
  modelId: string;
  status: DownloadStatus;
  bytesReceived: number;
  totalBytes: number | null;
  speedBytesPerSec: number;
  resumable: boolean;
  message: string;
  error?: string;
}
