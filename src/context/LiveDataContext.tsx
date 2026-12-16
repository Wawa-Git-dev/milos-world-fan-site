import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DatasetState, Snapshot } from '../../shared/types';
import { getJson } from '../lib/api';

/**
 * Polls our backend's cached snapshot. The backend, not the browser, talks to YouTube,
 * so polling every minute costs no YouTube quota.
 */
const POLL_MS = 60_000;

/**
 * Poll again just after the server's next scheduled YouTube refresh (it reports nextRefreshAt),
 * so new numbers show up within seconds, but never more often than every 10s or less than every 60s.
 * Polling our own server costs no YouTube quota: it only reads the server's cache.
 */
function nextPollDelay(s: Snapshot) {
  const st = s.status;
  const next = [st.channel, st.uploads, st.stats]
    .map((d) => (d.nextRefreshAt ? Date.parse(d.nextRefreshAt) - Date.parse(st.serverTime) : Infinity))
    .filter((ms) => ms > 0);
  const soonest = Math.min(...next, POLL_MS);
  return Math.max(10_000, Math.min(POLL_MS, soonest + 3_000));
}
const STORAGE_KEY = 'milos-world:snapshot:v1';

export type Connection = 'loading' | 'ok' | 'error';

interface LiveData {
  snapshot: Snapshot | null;
  connection: Connection;
  /** a request to the backend is in flight */
  fetching: boolean;
  /** when the browser last got a successful response */
  receivedAt: number | null;
  error: string | null;
  refresh: () => void;
}

const Ctx = createContext<LiveData | null>(null);

function readStored(): Snapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Snapshot) : null;
  } catch {
    return null;
  }
}

export function LiveDataProvider({ children }: { children: ReactNode }) {
  // last snapshot this browser saw: shown immediately, and kept if the server becomes unreachable
  const [snapshot, setSnapshot] = useState<Snapshot | null>(readStored);
  const [connection, setConnection] = useState<Connection>('loading');
  const [fetching, setFetching] = useState(false);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const failures = useRef(0);
  const timer = useRef<number>(0);

  const load = useCallback(async () => {
    window.clearTimeout(timer.current);
    // background tabs don't fetch, but keep a slow heartbeat in case visibility events are missed
    if (document.visibilityState === 'hidden') {
      timer.current = window.setTimeout(load, POLL_MS);
      return;
    }
    setFetching(true);
    let delay = POLL_MS;
    try {
      const s = await getJson<Snapshot>('/api/snapshot');
      delay = nextPollDelay(s);
      setSnapshot(s);
      setReceivedAt(Date.now());
      setConnection('ok');
      setError(null);
      failures.current = 0;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch {
        /* storage full or blocked: fine */
      }
    } catch (err) {
      failures.current += 1;
      setConnection('error');
      setError((err as Error).message);
      delay = Math.min(POLL_MS * 2, 5_000 * 2 ** (failures.current - 1)); // 5s, 10s, 20s … 2 min
    } finally {
      setFetching(false);
      timer.current = window.setTimeout(load, delay);
    }
  }, []);

  useEffect(() => {
    void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
      else window.clearTimeout(timer.current);
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', load);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', load);
    };
  }, [load]);

  const value = useMemo(
    () => ({ snapshot, connection, fetching, receivedAt, error, refresh: () => void load() }),
    [snapshot, connection, fetching, receivedAt, error, load],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLiveData() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLiveData must be used inside <LiveDataProvider>');
  return v;
}

/* ───────────── freshness helpers ───────────── */

/** Ticks every 20s so "x minutes ago" labels stay current. */
export function useNow(ms = 20_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

/** Fresh = refreshed within two of its own intervals (plus a minute of slack). */
export const isFresh = (d: DatasetState | undefined, now: number) =>
  !!d?.updatedAt && now - Date.parse(d.updatedAt) < (d.intervalSec * 2 + 60) * 1000;

export function ago(iso: string | null | undefined, now: number) {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  // floored like YouTube's own labels: 13 days is "1 week ago", not "2 weeks ago"
  const d = Math.floor(s / 86_400);
  const unit = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'} ago`;
  if (d < 7) return unit(Math.max(1, d), 'day');
  if (d < 30) return unit(Math.floor(d / 7), 'week');
  if (d < 365) return unit(Math.max(1, Math.floor(d / 30.44)), 'month');
  return unit(Math.floor(d / 365.25), 'year');
}
