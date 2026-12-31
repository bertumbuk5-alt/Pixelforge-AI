import type { StoredModelRecord } from '../models/modelTypes';
import type {
  AppSettings,
  BenchmarkRecord,
  DiagnosticCheckResult,
  HistoryRecord,
  RetainedResultRecord,
} from '../types/app';
import { DEFAULT_SETTINGS } from '../types/app';
import { normalizeSoundTheme } from '../services/soundLogic';

const DB_NAME = 'pixelforge-ai-db';
const DB_VERSION = 2;
const STORE_MODELS = 'models';
const STORE_SETTINGS = 'settings';
const STORE_DIAGNOSTICS = 'diagnostics';
const STORE_HISTORY = 'history';
const STORE_BENCHMARKS = 'benchmarks';
const STORE_RESULTS = 'results';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MODELS)) {
        db.createObjectStore(STORE_MODELS, { keyPath: 'modelId' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_DIAGNOSTICS)) {
        db.createObjectStore(STORE_DIAGNOSTICS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BENCHMARKS)) {
        db.createObjectStore(STORE_BENCHMARKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_RESULTS)) {
        db.createObjectStore(STORE_RESULTS, { keyPath: 'historyId' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
    request.onblocked = () => reject(new Error('IndexedDB upgrade is blocked by another tab.'));
  });
}

export class IndexedDBStorage {
  async isAvailable(): Promise<boolean> {
    try {
      const db = await openDatabase();
      db.close();
      return true;
    } catch {
      return false;
    }
  }

  async saveModel(record: StoredModelRecord): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MODELS, 'readwrite');
      tx.objectStore(STORE_MODELS).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to save model to IndexedDB.'));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error('Saving model to IndexedDB was aborted (possible quota exceeded).'));
      };
    });
  }

  async getModel(modelId: string): Promise<StoredModelRecord | null> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MODELS, 'readonly');
      const req = tx.objectStore(STORE_MODELS).get(modelId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredModelRecord | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to read model from IndexedDB.'));
      };
    });
  }

  async listModelsMetadata(): Promise<Array<Omit<StoredModelRecord, 'blob'>>> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MODELS, 'readonly');
      const req = tx.objectStore(STORE_MODELS).getAll();
      req.onsuccess = () => {
        db.close();
        const records = (req.result as StoredModelRecord[]) ?? [];
        resolve(
          records.map(({ blob: _blob, ...meta }) => meta)
        );
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to list stored models.'));
      };
    });
  }

  async updateModelLastLoaded(modelId: string, timestamp: number): Promise<void> {
    const existing = await this.getModel(modelId);
    if (!existing) return;
    existing.lastLoadedAt = timestamp;
    await this.saveModel(existing);
  }

  async deleteModel(modelId: string): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MODELS, 'readwrite');
      tx.objectStore(STORE_MODELS).delete(modelId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to delete model from IndexedDB.'));
      };
    });
  }

  async clearAllModels(): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MODELS, 'readwrite');
      tx.objectStore(STORE_MODELS).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to clear models from IndexedDB.'));
      };
    });
  }

  async getTotalModelsSizeBytes(): Promise<number> {
    const metas = await this.listModelsMetadata();
    return metas.reduce((sum, m) => sum + (m.sizeBytes || 0), 0);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SETTINGS, 'readwrite');
        tx.objectStore(STORE_SETTINGS).put({ key: 'app', value: settings });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      // Non-fatal fallback
    }
  }

  async loadSettings(): Promise<AppSettings> {
    try {
      const db = await openDatabase();
      return await new Promise<AppSettings>((resolve) => {
        const tx = db.transaction(STORE_SETTINGS, 'readonly');
        const req = tx.objectStore(STORE_SETTINGS).get('app');
        req.onsuccess = () => {
          db.close();
          const saved = req.result?.value as Partial<AppSettings> | undefined;
          resolve({
            ...DEFAULT_SETTINGS,
            ...saved,
            soundTheme: normalizeSoundTheme(saved?.soundTheme),
          });
        };
        req.onerror = () => {
          db.close();
          resolve(DEFAULT_SETTINGS);
        };
      });
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  async saveDiagnosticRun(results: DiagnosticCheckResult[]): Promise<void> {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_DIAGNOSTICS, 'readwrite');
        tx.objectStore(STORE_DIAGNOSTICS).put({
          id: 'latest',
          results,
          timestamp: Date.now(),
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      // Ignore non-fatal diagnostic persistence failure
    }
  }

  // --- History ---
  async saveHistoryRecord(record: HistoryRecord): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to save history record.'));
      };
    });
  }

  async listHistory(): Promise<HistoryRecord[]> {
    try {
      const db = await openDatabase();
      return await new Promise<HistoryRecord[]>((resolve) => {
        const tx = db.transaction(STORE_HISTORY, 'readonly');
        const req = tx.objectStore(STORE_HISTORY).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = (req.result as HistoryRecord[]) ?? [];
          rows.sort((a, b) => b.completedAt - a.completedAt);
          resolve(rows);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      });
    } catch {
      return [];
    }
  }

  async deleteHistoryRecord(id: string): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_HISTORY, STORE_RESULTS], 'readwrite');
      tx.objectStore(STORE_HISTORY).delete(id);
      tx.objectStore(STORE_RESULTS).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to delete history entry.'));
      };
    });
  }

  async clearHistory(): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_HISTORY, STORE_RESULTS], 'readwrite');
      tx.objectStore(STORE_HISTORY).clear();
      tx.objectStore(STORE_RESULTS).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to clear history.'));
      };
    });
  }

  // --- Retained Result Blobs (optional) ---
  async saveRetainedResult(record: RetainedResultRecord): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_RESULTS, 'readwrite');
      tx.objectStore(STORE_RESULTS).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to save enhanced result locally.'));
      };
    });
  }

  async getRetainedResult(historyId: string): Promise<RetainedResultRecord | null> {
    try {
      const db = await openDatabase();
      return await new Promise<RetainedResultRecord | null>((resolve) => {
        const tx = db.transaction(STORE_RESULTS, 'readonly');
        const req = tx.objectStore(STORE_RESULTS).get(historyId);
        req.onsuccess = () => {
          db.close();
          resolve((req.result as RetainedResultRecord | undefined) ?? null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      });
    } catch {
      return null;
    }
  }

  async getRetainedResultsStats(): Promise<{ count: number; bytes: number }> {
    try {
      const db = await openDatabase();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_RESULTS, 'readonly');
        const req = tx.objectStore(STORE_RESULTS).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = (req.result as RetainedResultRecord[]) ?? [];
          resolve({
            count: rows.length,
            bytes: rows.reduce((sum, r) => sum + (r.sizeBytes || 0), 0),
          });
        };
        req.onerror = () => {
          db.close();
          resolve({ count: 0, bytes: 0 });
        };
      });
    } catch {
      return { count: 0, bytes: 0 };
    }
  }

  async clearRetainedResults(): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_RESULTS, STORE_HISTORY], 'readwrite');
      tx.objectStore(STORE_RESULTS).clear();
      const historyStore = tx.objectStore(STORE_HISTORY);
      const req = historyStore.getAll();
      req.onsuccess = () => {
        const rows = (req.result as HistoryRecord[]) ?? [];
        for (const row of rows) {
          if (row.resultRetained) {
            historyStore.put({ ...row, resultRetained: false, resultBytes: 0 });
          }
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to clear stored results.'));
      };
    });
  }

  // --- Benchmarks ---
  async saveBenchmark(record: BenchmarkRecord): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BENCHMARKS, 'readwrite');
      tx.objectStore(STORE_BENCHMARKS).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to save benchmark record.'));
      };
    });
  }

  async listBenchmarks(): Promise<BenchmarkRecord[]> {
    try {
      const db = await openDatabase();
      return await new Promise<BenchmarkRecord[]>((resolve) => {
        const tx = db.transaction(STORE_BENCHMARKS, 'readonly');
        const req = tx.objectStore(STORE_BENCHMARKS).getAll();
        req.onsuccess = () => {
          db.close();
          const rows = (req.result as BenchmarkRecord[]) ?? [];
          rows.sort((a, b) => b.timestamp - a.timestamp);
          resolve(rows);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      });
    } catch {
      return [];
    }
  }

  async deleteBenchmark(id: string): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BENCHMARKS, 'readwrite');
      tx.objectStore(STORE_BENCHMARKS).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to delete benchmark.'));
      };
    });
  }

  async clearBenchmarks(): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BENCHMARKS, 'readwrite');
      tx.objectStore(STORE_BENCHMARKS).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Failed to clear benchmarks.'));
      };
    });
  }
}

export const dbStorage = new IndexedDBStorage();
