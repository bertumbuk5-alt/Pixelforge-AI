import type { CacheBucketInfo, StorageEstimateInfo } from '../types/app';
import { dbStorage } from './IndexedDBStorage';

export const PARTIAL_CACHE_NAME = 'pixelforge-model-cache-v1';

export class ModelCache {
  async getStorageEstimate(): Promise<StorageEstimateInfo> {
    let modelsBytes = 0;
    let historyCount = 0;
    let benchmarksCount = 0;
    let retainedResultsCount = 0;
    let retainedResultsBytes = 0;

    try {
      const [mBytes, history, benchmarks, resStats] = await Promise.all([
        dbStorage.getTotalModelsSizeBytes(),
        dbStorage.listHistory(),
        dbStorage.listBenchmarks(),
        dbStorage.getRetainedResultsStats(),
      ]);
      modelsBytes = mBytes;
      historyCount = history.length;
      benchmarksCount = benchmarks.length;
      retainedResultsCount = resStats.count;
      retainedResultsBytes = resStats.bytes;
    } catch {
      // Keep zero defaults
    }

    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        return {
          supported: true,
          usageBytes: estimate.usage ?? modelsBytes + retainedResultsBytes,
          quotaBytes: estimate.quota ?? 0,
          modelsBytes,
          historyCount,
          benchmarksCount,
          retainedResultsCount,
          retainedResultsBytes,
        };
      } catch {
        return {
          supported: false,
          usageBytes: modelsBytes + retainedResultsBytes,
          quotaBytes: 0,
          modelsBytes,
          historyCount,
          benchmarksCount,
          retainedResultsCount,
          retainedResultsBytes,
        };
      }
    }

    return {
      supported: false,
      usageBytes: modelsBytes + retainedResultsBytes,
      quotaBytes: 0,
      modelsBytes,
      historyCount,
      benchmarksCount,
      retainedResultsCount,
      retainedResultsBytes,
    };
  }

  async requestPersistentStorage(): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      try {
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    }
    return false;
  }

  async isPersisted(): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persisted) {
      try {
        return await navigator.storage.persisted();
      } catch {
        return false;
      }
    }
    return false;
  }

  async getCacheNames(): Promise<string[]> {
    if (typeof caches === 'undefined') return [];
    try {
      return await caches.keys();
    } catch {
      return [];
    }
  }

  async getCacheBuckets(): Promise<CacheBucketInfo[]> {
    if (typeof caches === 'undefined') return [];
    try {
      const names = await caches.keys();
      const buckets: CacheBucketInfo[] = [];
      for (const name of names) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        buckets.push({
          name,
          entryCount: keys.length,
          estimatedBytes: null, // Cache API does not expose byte sizes without reading every blob
        });
      }
      return buckets;
    } catch {
      return [];
    }
  }

  async clearCacheBucket(name: string): Promise<boolean> {
    if (typeof caches === 'undefined') return false;
    try {
      return await caches.delete(name);
    } catch {
      return false;
    }
  }

  async clearRuntimeCaches(): Promise<number> {
    if (typeof caches === 'undefined') return 0;
    try {
      const names = await caches.keys();
      let deleted = 0;
      for (const name of names) {
        if (name.includes('ort-runtime') || name.includes('pixelforge')) {
          const ok = await caches.delete(name);
          if (ok) deleted++;
        }
      }
      return deleted;
    } catch {
      return 0;
    }
  }
}

export const modelCache = new ModelCache();
