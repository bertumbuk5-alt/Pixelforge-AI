import { useCallback, useEffect, useState } from 'react';
import type { HardwareInfo } from '../types/app';
import { aiEngine } from '../engine/AIEngine';

export function useHardware() {
  const [hardware, setHardware] = useState<HardwareInfo | null>(null);
  const [detecting, setDetecting] = useState(true);

  const refresh = useCallback(async () => {
    setDetecting(true);
    try {
      const info = await aiEngine.detectHardware();
      setHardware(info);
    } finally {
      setDetecting(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { hardware, detecting, refresh };
}
