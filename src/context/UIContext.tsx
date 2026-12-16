import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Video } from '../data/channel';

export interface Toast {
  id: number;
  title: string;
  body?: string;
  tone?: 'info' | 'success';
}

interface UIState {
  toasts: Toast[];
  toast: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
  playing: Video | null;
  play: (v: Video) => void;
  closePlayer: () => void;
}

const Ctx = createContext<UIState | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [playing, setPlaying] = useState<Video | null>(null);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (t: Omit<Toast, 'id'>) => {
      const id = ++seq.current;
      setToasts((list) => [...list.slice(-2), { ...t, id }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const play = useCallback((v: Video) => setPlaying(v), []);
  const closePlayer = useCallback(() => setPlaying(null), []);

  const value = useMemo(
    () => ({ toasts, toast, dismiss, playing, play, closePlayer }),
    [toasts, toast, dismiss, playing, play, closePlayer],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUI must be used inside <UIProvider>');
  return v;
}
