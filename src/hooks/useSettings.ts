import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, type AppSettings } from '../types/app';
import { dbStorage } from '../storage/IndexedDBStorage';

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    dbStorage.loadSettings().then((saved) => {
      if (active) {
        setSettings(saved);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void dbStorage.saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    void dbStorage.saveSettings(DEFAULT_SETTINGS);
  }, []);

  return { settings, loaded, updateSettings, resetSettings };
}
