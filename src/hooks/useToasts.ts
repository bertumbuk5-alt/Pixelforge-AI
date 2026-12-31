import { useCallback, useEffect, useRef, useState } from 'react';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  exiting: boolean;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
    const removeTimer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      timers.current.delete(id);
    }, 180);
    timers.current.set(id, removeTimer);
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastTone = 'info', durationMs = 3400) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone, exiting: false }]);
      const timer = window.setTimeout(() => {
        dismiss(id);
      }, durationMs);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss]
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const timerId of map.values()) {
        window.clearTimeout(timerId);
      }
      map.clear();
    };
  }, []);

  return { toasts, pushToast, dismissToast: dismiss };
}
