export type NavTab =
  | 'workspace'
  | 'marketplace'
  | 'lab'
  | 'queue'
  | 'history'
  | 'benchmark'
  | 'storage'
  | 'hardware'
  | 'settings';

export type ExecutionMode = 'auto' | 'gpu' | 'cpu';

export type ActualExecutionProvider = 'webgpu' | 'wasm' | 'uninitialized';

export type UpscaleTarget = 2 | 4 | 8;

export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export type EnhancementPresetId =
  | 'balanced'
  | 'natural'
  | 'detail-recovery'
  | 'soft';

export type ModelVerificationStatus =
  | 'verified'
  | 'pending'
  | 'incompatible'
  | 'checksum-failed'
  | 'license-unknown'
  | 'unsupported';

export type ProcessingPhase =
  | 'idle'
  | 'initializing'
  | 'loading-model'
  | 'preprocessing'
  | 'processing-tiles'
  | 'reassembling'
  | 'postprocessing'
  | 'completed'
  | 'cancelled'
  | 'error';

export type ErrorCode =
  | 'WEBGPU_UNAVAILABLE'
  | 'MODEL_DOWNLOAD_FAILED'
  | 'MODEL_INVALID'
  | 'SHA256_MISMATCH'
  | 'UNSUPPORTED_OPERATORS'
  | 'INSUFFICIENT_MEMORY'
  | 'UNSUPPORTED_IMAGE_FORMAT'
  | 'IMAGE_TOO_LARGE'
  | 'INFERENCE_FAILED'
  | 'STORAGE_UNAVAILABLE'
  | 'PROCESSING_CANCELLED'
  | 'NO_MODEL_LOADED';

export interface AppError {
  code: ErrorCode;
  title: string;
  message: string;
  detail?: string;
  offerWasmFallback?: boolean;
  timestamp: number;
}

export interface ImageMetadata {
  name: string;
  mimeType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  hasAlpha: boolean;
  objectUrl: string;
  lastModified?: number;
}

export interface ImageAnalysisResult {
  width: number;
  height: number;
  megapixels: number;
  resolutionTier: 'small' | 'standard' | 'large' | 'very-large';
  aspectRatioLabel: string;
  hasAlpha: boolean;
  blurScore: number; // Laplacian variance heuristic (higher = sharper)
  blurLabel: 'soft' | 'moderate' | 'sharp';
  noiseScore: number; // High-frequency residual MAD heuristic (higher = noisier)
  noiseLabel: 'low' | 'moderate' | 'high';
  meanLuminance: number; // 0..255
  dynamicRange: number; // 0..255
  recommendedScale: 2 | 4;
  recommendedPreset: EnhancementPresetId;
  recommendedStrategy: string;
  caveat: string;
}

export interface EnhancedResult {
  objectUrl: string;
  blob: Blob;
  width: number;
  height: number;
  mimeType: string;
  durationMs: number;
  modelLoadMs: number;
  inferenceMs: number;
  tilesProcessed: number;
  tileSizeUsed: number;
  tileSizeAdapted: boolean;
  providerUsed: ActualExecutionProvider;
  modelId: string;
  modelName: string;
  scaleFactor: number;
  stageCount: number;
  presetUsed: EnhancementPresetId;
}

export interface HistoryRecord {
  id: string;
  fileName: string;
  inputWidth: number;
  inputHeight: number;
  outputWidth: number;
  outputHeight: number;
  modelId: string;
  modelName: string;
  scaleFactor: number;
  presetId: EnhancementPresetId;
  executionProvider: ActualExecutionProvider;
  tileSizeUsed: number;
  tilesProcessed: number;
  durationMs: number;
  inferenceMs: number;
  completedAt: number;
  resultRetained: boolean;
  resultBytes: number;
  source: 'workspace' | 'queue' | 'lab';
}

export interface RetainedResultRecord {
  historyId: string;
  mimeType: string;
  sizeBytes: number;
  savedAt: number;
  blob: Blob;
}

export interface BenchmarkRecord {
  id: string;
  modelId: string;
  modelName: string;
  imageLabel: string;
  inputWidth: number;
  inputHeight: number;
  outputWidth: number;
  outputHeight: number;
  scaleFactor: number;
  tileSizeUsed: number;
  tilesProcessed: number;
  executionModeRequested: ExecutionMode;
  executionProviderUsed: ActualExecutionProvider;
  modelLoadMs: number;
  inferenceMs: number;
  totalMs: number;
  browserName: string;
  platform: string;
  isMobile: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGB: number | null;
  webGpuAdapterName: string | null;
  timestamp: number;
}

export type QueueJobStatus =
  | 'waiting'
  | 'preparing'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface QueueJob {
  id: string;
  file: File;
  fileName: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  mimeType: string;
  targetScale: UpscaleTarget;
  modelId: string;
  presetId: EnhancementPresetId;
  status: QueueJobStatus;
  progressPercent: number; // null-like handled by progressIndeterminate
  progressIndeterminate: boolean;
  statusMessage: string;
  errorMessage?: string;
  result?: EnhancedResult;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface HardwareInfo {
  webGpuAvailable: boolean;
  webGpuAdapterName: string | null;
  webGpuVendor: string | null;
  webGpuArchitecture: string | null;
  webGpuDescription: string | null;
  webGpuLimits: {
    maxTextureDimension2D?: number;
    maxBufferSize?: number;
    maxStorageBufferBindingSize?: number;
    maxComputeWorkgroupStorageSize?: number;
  } | null;
  wasmAvailable: boolean;
  wasmSimdSupported: boolean;
  wasmThreadsSupported: boolean;
  crossOriginIsolated: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGB: number | null;
  userAgent: string;
  browserName: string;
  platform: string;
  isMobile: boolean;
  recommendedTileSize: number;
  maxSafeInputMegapixels: number;
  maxSafeOutputDimension: number;
  detectedAt: number;
}

export type DeviceProfileTier =
  | 'high-performance'
  | 'mid-range'
  | 'low-end'
  | 'unknown';

export interface DeviceProfile {
  tier: DeviceProfileTier;
  label: string;
  confidence: 'high' | 'moderate' | 'limited';
  summary: string;
  reasons: string[];
  recommendedExecutionMode: ExecutionMode;
  recommendedTileSize: number;
  recommendedMaxMegapixels: number;
  benchmarkCount: number;
  fastestProviderObserved: ActualExecutionProvider | null;
  avgMsPerMegapixelOut: number | null;
}

export interface ProcessingProgress {
  phase: ProcessingPhase;
  percent: number;
  currentTile: number;
  totalTiles: number;
  currentStage: number;
  totalStages: number;
  elapsedMs: number;
  estimatedRemainingMs: number | null;
  message: string;
}

export type AppLanguage = 'en' | 'id';

export type AnimationQuality = 'performance' | 'balanced' | 'full';

export type SoundTheme = 'lavender' | 'default' | 'silent' | 'tulip';

export interface AppSettings {
  language: AppLanguage;
  executionMode: ExecutionMode;
  tileSize: number; // 0 = Auto adaptive
  tileOverlap: number;
  maxInputMegapixels: number;
  maxOutputPixels: number;
  enableTwoStage8x: boolean;
  preserveTransparency: boolean;
  showCheckerboard: boolean;
  defaultExportFormat: ExportFormat;
  defaultJpegQuality: number;
  exportFilenameTemplate: string;
  queueNotificationsEnabled: boolean;
  autoUnloadAfterRun: boolean;
  retainResultsInHistory: boolean;
  favoriteModelId: string | null;
  // Appearance & Interaction
  animationsEnabled: boolean;
  animationQuality: AnimationQuality;
  soundEnabled: boolean;
  soundTheme: SoundTheme;
  soundVolume: number; // 0..1
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  executionMode: 'auto',
  tileSize: 0,
  tileOverlap: 16,
  maxInputMegapixels: 16,
  maxOutputPixels: 64_000_000,
  enableTwoStage8x: false,
  preserveTransparency: true,
  showCheckerboard: true,
  defaultExportFormat: 'image/png',
  defaultJpegQuality: 0.92,
  exportFilenameTemplate: '{name}_{model}_{scale}x.{ext}',
  queueNotificationsEnabled: false,
  autoUnloadAfterRun: false,
  retainResultsInHistory: false,
  favoriteModelId: null,
  animationsEnabled: true,
  animationQuality: 'balanced',
  soundEnabled: true,
  soundTheme: 'lavender',
  soundVolume: 0.45,
};

export interface DiagnosticCheckResult {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail' | 'skipped' | 'running';
  summary: string;
  detail?: string;
  durationMs?: number;
}

export interface StorageEstimateInfo {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  modelsBytes: number;
  historyCount: number;
  benchmarksCount: number;
  retainedResultsCount: number;
  retainedResultsBytes: number;
}

export interface CacheBucketInfo {
  name: string;
  entryCount: number;
  estimatedBytes: number | null;
}
