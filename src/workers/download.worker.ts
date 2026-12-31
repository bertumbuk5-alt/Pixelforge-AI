/// <reference lib="webworker" />

export type DownloadWorkerCommand =
  | {
      type: 'start';
      modelId: string;
      url: string;
      expectedSha256: string | null;
      expectedSizeBytes: number | null;
    }
  | { type: 'pause'; modelId: string }
  | { type: 'cancel'; modelId: string };

export type DownloadWorkerEvent = {
  modelId: string;
  status: 'downloading' | 'paused' | 'verifying' | 'completed' | 'cancelled' | 'error';
  bytesReceived: number;
  totalBytes: number | null;
  speedBytesPerSec: number;
  resumable: boolean;
  message: string;
  error?: string;
  sha256Actual?: string;
  buffer?: ArrayBuffer;
};

interface WorkerDownloadState {
  controller: AbortController | null;
  chunks: Uint8Array[];
  received: number;
  total: number | null;
  resumable: boolean;
  paused: boolean;
  cancelled: boolean;
}

const downloads = new Map<string, WorkerDownloadState>();

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const view = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < view.length; i++) {
    hex += view[i].toString(16).padStart(2, '0');
  }
  return hex;
}

self.onmessage = async (event: MessageEvent<DownloadWorkerCommand>) => {
  const cmd = event.data;

  if (cmd.type === 'pause') {
    const st = downloads.get(cmd.modelId);
    if (st) {
      st.paused = true;
      st.controller?.abort();
    }
    return;
  }

  if (cmd.type === 'cancel') {
    const st = downloads.get(cmd.modelId);
    if (st) {
      st.cancelled = true;
      st.paused = false;
      st.chunks = [];
      st.received = 0;
      st.controller?.abort();
      downloads.delete(cmd.modelId);
    }
    self.postMessage({
      modelId: cmd.modelId,
      status: 'cancelled',
      bytesReceived: 0,
      totalBytes: null,
      speedBytesPerSec: 0,
      resumable: false,
      message: 'Download cancelled.',
    } satisfies DownloadWorkerEvent);
    return;
  }

  if (cmd.type === 'start') {
    const existing = downloads.get(cmd.modelId);
    const st: WorkerDownloadState =
      existing && existing.paused
        ? existing
        : {
            controller: null,
            chunks: [],
            received: 0,
            total: cmd.expectedSizeBytes,
            resumable: false,
            paused: false,
            cancelled: false,
          };

    st.paused = false;
    st.cancelled = false;
    st.controller = new AbortController();
    downloads.set(cmd.modelId, st);

    const headers: Record<string, string> = {};
    if (st.received > 0 && st.resumable) {
      headers['Range'] = `bytes=${st.received}-`;
    } else if (st.received > 0) {
      st.chunks = [];
      st.received = 0;
    }

    try {
      const response = await fetch(cmd.url, {
        headers,
        signal: st.controller.signal,
        mode: 'cors',
      });
      if (!response.ok && response.status !== 206) {
        throw new Error(`HTTP ${response.status} ${response.statusText || ''}`.trim());
      }

      const acceptRanges = response.headers.get('accept-ranges') || '';
      const contentRange = response.headers.get('content-range');
      st.resumable = acceptRanges.toLowerCase().includes('bytes') || Boolean(contentRange);

      if (response.status === 200 && st.received > 0) {
        st.chunks = [];
        st.received = 0;
      }

      if (contentRange) {
        const m = contentRange.match(/\/(\d+)$/);
        if (m) st.total = Number(m[1]);
      } else {
        const cl = response.headers.get('content-length');
        if (cl) {
          st.total = response.status === 206 ? st.received + Number(cl) : Number(cl);
        }
      }

      if (!response.body) {
        const buf = new Uint8Array(await response.arrayBuffer());
        st.chunks.push(buf);
        st.received += buf.byteLength;
      } else {
        const reader = response.body.getReader();
        const start = performance.now();
        let bytesSince = 0;
        let lastEmit = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            st.chunks.push(value);
            st.received += value.byteLength;
            bytesSince += value.byteLength;
            const now = performance.now();
            if (now - lastEmit > 120) {
              const sec = Math.max(0.05, (now - start) / 1000);
              self.postMessage({
                modelId: cmd.modelId,
                status: 'downloading',
                bytesReceived: st.received,
                totalBytes: st.total,
                speedBytesPerSec: bytesSince / sec,
                resumable: st.resumable,
                message: 'Downloading weights in background worker…',
              } satisfies DownloadWorkerEvent);
              lastEmit = now;
            }
          }
        }
      }

      const totalSize = st.chunks.reduce((s, c) => s + c.byteLength, 0);
      const merged = new Uint8Array(totalSize);
      let off = 0;
      for (const c of st.chunks) {
        merged.set(c, off);
        off += c.byteLength;
      }

      self.postMessage({
        modelId: cmd.modelId,
        status: 'verifying',
        bytesReceived: totalSize,
        totalBytes: totalSize,
        speedBytesPerSec: 0,
        resumable: st.resumable,
        message: 'Computing SHA-256 integrity hash…',
      } satisfies DownloadWorkerEvent);

      const actualHash = await sha256Hex(merged.buffer);
      if (cmd.expectedSha256 && actualHash.toLowerCase() !== cmd.expectedSha256.toLowerCase()) {
        downloads.delete(cmd.modelId);
        self.postMessage({
          modelId: cmd.modelId,
          status: 'error',
          bytesReceived: totalSize,
          totalBytes: totalSize,
          speedBytesPerSec: 0,
          resumable: false,
          message: 'SHA-256 checksum mismatch',
          error: `Expected ${cmd.expectedSha256.slice(0, 12)}…, received ${actualHash.slice(0, 12)}….`,
        } satisfies DownloadWorkerEvent);
        return;
      }

      downloads.delete(cmd.modelId);
      const transferBuf = merged.buffer;
      self.postMessage(
        {
          modelId: cmd.modelId,
          status: 'completed',
          bytesReceived: totalSize,
          totalBytes: totalSize,
          speedBytesPerSec: 0,
          resumable: false,
          message: 'Verified download complete.',
          sha256Actual: actualHash,
          buffer: transferBuf,
        } satisfies DownloadWorkerEvent,
        [transferBuf]
      );
    } catch (err) {
      if (st.paused) {
        self.postMessage({
          modelId: cmd.modelId,
          status: 'paused',
          bytesReceived: st.received,
          totalBytes: st.total,
          speedBytesPerSec: 0,
          resumable: st.resumable,
          message: st.resumable ? 'Paused (resumable).' : 'Paused (server may restart).',
        } satisfies DownloadWorkerEvent);
        return;
      }
      if (st.cancelled) {
        downloads.delete(cmd.modelId);
        return;
      }
      downloads.delete(cmd.modelId);
      const message = err instanceof Error ? err.message : String(err);
      self.postMessage({
        modelId: cmd.modelId,
        status: 'error',
        bytesReceived: st.received,
        totalBytes: st.total,
        speedBytesPerSec: 0,
        resumable: false,
        message,
        error: message,
      } satisfies DownloadWorkerEvent);
    }
  }
};
