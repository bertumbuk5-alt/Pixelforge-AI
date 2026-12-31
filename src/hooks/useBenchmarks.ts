import { useCallback, useEffect, useState } from 'react';
import { dbStorage } from '../storage/IndexedDBStorage';
import type { BenchmarkRecord } from '../types/app';

export function useBenchmarks() {
  const [benchmarks, setBenchmarks] = useState<BenchmarkRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const rows = await dbStorage.listBenchmarks();
    setBenchmarks(rows);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addBenchmark = useCallback(
    async (record: BenchmarkRecord) => {
      await dbStorage.saveBenchmark(record);
      await refresh();
    },
    [refresh]
  );

  const deleteBenchmark = useCallback(
    async (id: string) => {
      await dbStorage.deleteBenchmark(id);
      await refresh();
    },
    [refresh]
  );

  const clearBenchmarks = useCallback(async () => {
    await dbStorage.clearBenchmarks();
    await refresh();
  }, [refresh]);

  return {
    benchmarks,
    loading,
    refresh,
    addBenchmark,
    deleteBenchmark,
    clearBenchmarks,
  };
}
