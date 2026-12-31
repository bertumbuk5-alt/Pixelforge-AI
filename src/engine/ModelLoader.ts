import type {
  DownloadProgress,
  ModelCategory,
  ModelDefinition,
  StoredModelRecord,
} from '../models/modelTypes';
import { dbStorage } from '../storage/IndexedDBStorage';
import { computeBlobSha256Hex, computeSha256Hex, verifySha256Match } from '../utils/sha256';
import { isModelDownloadable, isValidOnnxFileExtension } from '../utils/modelValidation';

interface ActiveDownloadState {
  controller: AbortController | null;
  chunks: Uint8Array[];
  receivedBytes: number;
  totalBytes: number | null;
  resumable: boolean;
  paused: boolean;
  cancelled: boolean;
}

export class ModelLoader {
  private activeDownloads = new Map<string, ActiveDownloadState>();

  async downloadModel(
    model: ModelDefinition,
    onProgress: (progress: DownloadProgress) => void
  ): Promise<StoredModelRecord> {
    if (!isModelDownloadable(model) || !model.downloadUrl) {
      throw new Error('Model source not configured or missing verified SHA-256 checksum.');
    }

    const existing = this.activeDownloads.get(model.id);
    const state: ActiveDownloadState = existing && existing.paused
      ? existing
      : {
          controller: null,
          chunks: [],
          receivedBytes: 0,
          totalBytes: model.fileSizeBytes,
          resumable: false,
          paused: false,
          cancelled: false,
        };

    state.paused = false;
    state.cancelled = false;
    state.controller = new AbortController();
    this.activeDownloads.set(model.id, state);

    const headers: Record<string, string> = {};
    if (state.receivedBytes > 0 && state.resumable) {
      headers['Range'] = `bytes=${state.receivedBytes}-`;
    } else if (state.receivedBytes > 0 && !state.resumable) {
      state.chunks = [];
      state.receivedBytes = 0;
    }

    onProgress({
      modelId: model.id,
      status: 'downloading',
      bytesReceived: state.receivedBytes,
      totalBytes: state.totalBytes,
      speedBytesPerSec: 0,
      resumable: state.resumable,
      message: state.receivedBytes > 0 ? 'Resuming download…' : 'Connecting to model host…',
    });

    try {
      const response = await fetch(model.downloadUrl, {
        headers,
        signal: state.controller.signal,
        mode: 'cors',
      });

      if (!response.ok && response.status !== 206) {
        throw new Error(`HTTP ${response.status} (${response.statusText || 'Download failed'})`);
      }

      const acceptRanges = response.headers.get('accept-ranges') || '';
      const contentRange = response.headers.get('content-range');
      state.resumable = acceptRanges.toLowerCase().includes('bytes') || Boolean(contentRange);

      if (response.status === 200 && state.receivedBytes > 0) {
        // Server ignored Range header; restart cleanly
        state.chunks = [];
        state.receivedBytes = 0;
      }

      if (contentRange) {
        const match = contentRange.match(/\/(\d+)$/);
        if (match) state.totalBytes = Number(match[1]);
      } else {
        const contentLen = response.headers.get('content-length');
        if (contentLen) {
          const len = Number(contentLen);
          state.totalBytes = response.status === 206 ? state.receivedBytes + len : len;
        }
      }

      if (!response.body) {
        const buf = new Uint8Array(await response.arrayBuffer());
        state.chunks.push(buf);
        state.receivedBytes += buf.byteLength;
      } else {
        const reader = response.body.getReader();
        const startTime = performance.now();
        let bytesSinceStart = 0;
        let lastReport = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            state.chunks.push(value);
            state.receivedBytes += value.byteLength;
            bytesSinceStart += value.byteLength;
            const now = performance.now();
            if (now - lastReport > 120) {
              const elapsedSec = Math.max(0.05, (now - startTime) / 1000);
              onProgress({
                modelId: model.id,
                status: 'downloading',
                bytesReceived: state.receivedBytes,
                totalBytes: state.totalBytes,
                speedBytesPerSec: bytesSinceStart / elapsedSec,
                resumable: state.resumable,
                message: 'Downloading model weights directly to browser…',
              });
              lastReport = now;
            }
          }
        }
      }

      if (state.paused) {
        onProgress({
          modelId: model.id,
          status: 'paused',
          bytesReceived: state.receivedBytes,
          totalBytes: state.totalBytes,
          speedBytesPerSec: 0,
          resumable: state.resumable,
          message: state.resumable ? 'Download paused (resumable).' : 'Paused (server may restart on resume).',
        });
        throw new DOMException('Paused', 'AbortError');
      }

      // Assemble downloaded bytes
      const totalSize = state.chunks.reduce((acc, c) => acc + c.byteLength, 0);
      const merged = new Uint8Array(totalSize);
      let offset = 0;
      for (const chunk of state.chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }

      onProgress({
        modelId: model.id,
        status: 'verifying',
        bytesReceived: totalSize,
        totalBytes: totalSize,
        speedBytesPerSec: 0,
        resumable: state.resumable,
        message: 'Verifying SHA-256 checksum integrity…',
      });

      const actualHash = await computeSha256Hex(merged);
      if (model.sha256 && !verifySha256Match(actualHash, model.sha256)) {
        this.activeDownloads.delete(model.id);
        const err = new Error(
          `SHA-256 mismatch. Expected ${model.sha256.slice(0, 12)}…, received ${actualHash.slice(0, 12)}….`
        );
        err.name = 'SHA256MismatchError';
        throw err;
      }

      onProgress({
        modelId: model.id,
        status: 'saving',
        bytesReceived: totalSize,
        totalBytes: totalSize,
        speedBytesPerSec: 0,
        resumable: state.resumable,
        message: 'Saving verified model into IndexedDB…',
      });

      const blob = new Blob([merged], { type: 'application/octet-stream' });
      const record: StoredModelRecord = {
        modelId: model.id,
        displayName: model.displayName,
        version: model.version,
        fileName: model.fileName ?? `${model.id}.onnx`,
        sizeBytes: blob.size,
        sha256Actual: actualHash,
        sha256Expected: model.sha256,
        checksumVerified: Boolean(model.sha256),
        nativeUpscaleFactor: model.nativeUpscaleFactor,
        supportsTwoStage8x: model.supportsTwoStage8x,
        supportedProviders: model.supportedProviders,
        isLocalImport: false,
        license: model.license,
        downloadedAt: Date.now(),
        lastLoadedAt: null,
        blob,
      };

      await dbStorage.saveModel(record);
      this.activeDownloads.delete(model.id);

      onProgress({
        modelId: model.id,
        status: 'completed',
        bytesReceived: blob.size,
        totalBytes: blob.size,
        speedBytesPerSec: 0,
        resumable: false,
        message: 'Model downloaded, SHA-256 verified, and saved locally.',
      });

      return record;
    } catch (err) {
      if (state.paused) {
        onProgress({
          modelId: model.id,
          status: 'paused',
          bytesReceived: state.receivedBytes,
          totalBytes: state.totalBytes,
          speedBytesPerSec: 0,
          resumable: state.resumable,
          message: state.resumable
            ? 'Download paused — click Resume to continue.'
            : 'Download paused — host did not advertise range resume.',
        });
        throw err;
      }
      if (state.cancelled) {
        this.activeDownloads.delete(model.id);
        onProgress({
          modelId: model.id,
          status: 'cancelled',
          bytesReceived: 0,
          totalBytes: state.totalBytes,
          speedBytesPerSec: 0,
          resumable: false,
          message: 'Download cancelled.',
        });
        throw err;
      }
      this.activeDownloads.delete(model.id);
      const message = err instanceof Error ? err.message : 'Download failed.';
      onProgress({
        modelId: model.id,
        status: 'error',
        bytesReceived: state.receivedBytes,
        totalBytes: state.totalBytes,
        speedBytesPerSec: 0,
        resumable: state.resumable,
        message,
        error: message,
      });
      throw err;
    }
  }

  pauseDownload(modelId: string): boolean {
    const state = this.activeDownloads.get(modelId);
    if (!state || !state.controller) return false;
    state.paused = true;
    state.controller.abort();
    return true;
  }

  cancelDownload(modelId: string): void {
    const state = this.activeDownloads.get(modelId);
    if (!state) return;
    state.cancelled = true;
    state.paused = false;
    state.chunks = [];
    state.receivedBytes = 0;
    state.controller?.abort();
    this.activeDownloads.delete(modelId);
  }

  async importLocalOnnxModel(opts: {
    file: File;
    displayName?: string;
    nativeUpscaleFactor: 2 | 4;
    expectedSha256?: string;
    category?: ModelCategory;
  }): Promise<StoredModelRecord> {
    if (!isValidOnnxFileExtension(opts.file.name)) {
      throw new Error('Only .onnx model files are supported.');
    }
    if (opts.file.size < 1024) {
      throw new Error('File is too small to be a valid ONNX model.');
    }

    const actualHash = await computeBlobSha256Hex(opts.file);
    const trimmedExpected = opts.expectedSha256?.trim() || null;

    if (trimmedExpected && !verifySha256Match(actualHash, trimmedExpected)) {
      const err = new Error(
        `SHA-256 mismatch. Expected ${trimmedExpected.slice(0, 12)}…, file computed ${actualHash.slice(0, 12)}….`
      );
      err.name = 'SHA256MismatchError';
      throw err;
    }

    const slug = opts.file.name
      .replace(/\.onnx$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom';

    const modelId = `local-${slug}-${actualHash.slice(0, 8)}`;
    const record: StoredModelRecord = {
      modelId,
      displayName: opts.displayName?.trim() || opts.file.name.replace(/\.onnx$/i, ''),
      version: 'Local import',
      fileName: opts.file.name,
      sizeBytes: opts.file.size,
      sha256Actual: actualHash,
      sha256Expected: trimmedExpected,
      checksumVerified: Boolean(trimmedExpected),
      nativeUpscaleFactor: opts.nativeUpscaleFactor,
      supportsTwoStage8x: opts.nativeUpscaleFactor === 4,
      supportedProviders: ['webgpu', 'wasm'],
      isLocalImport: true,
      category: opts.category ?? 'custom-local',
      license: 'User-provided file',
      downloadedAt: Date.now(),
      lastLoadedAt: null,
      blob: opts.file,
    };

    await dbStorage.saveModel(record);
    return record;
  }
}

export const modelLoader = new ModelLoader();
