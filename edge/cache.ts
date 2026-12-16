/**
 * "Last good data" cache for Pages Functions, in three layers:
 *   1. memory of the current worker instance (fastest)
 *   2. a KV namespace bound as YT_CACHE, if configured (shared by every data center)
 *   3. Cloudflare's Cache API (shared within a data center)
 * Entries are kept for 30 days, so a YouTube outage still serves the last real data.
 * Freshness is decided by `updatedAt` + the dataset's TTL, not by cache expiry.
 */
import type { DataSource } from '../shared/types';

export interface Entry<T> {
  data: T | null;
  updatedAt: string | null;
  lastAttemptAt: string | null;
  error: string | null;
  source: DataSource | null;
  /** after a failure, don't retry before this time (ms since epoch) */
  retryAt: number;
  failures: number;
}

const KEEP_SEC = 30 * 86_400;
const memory = new Map<string, Entry<unknown>>();
const cacheUrl = (key: string) => `https://milos-world-cache.internal/v1/${encodeURIComponent(key)}`;
const age = (e: Entry<unknown> | null | undefined) => (e?.updatedAt ? Date.parse(e.updatedAt) : 0);

async function readShared<T>(env: Env, key: string): Promise<Entry<T> | null> {
  try {
    if (env.YT_CACHE) {
      const text = await env.YT_CACHE.get(key, 'text');
      if (text) return JSON.parse(text) as Entry<T>;
    }
    const hit = await caches.default.match(cacheUrl(key));
    return hit ? ((await hit.json()) as Entry<T>) : null;
  } catch {
    return null; // a broken cache must never take the site down
  }
}

export async function readEntry<T>(env: Env, key: string, ttlSec: number): Promise<Entry<T> | null> {
  const mem = memory.get(key) as Entry<T> | undefined;
  if (mem && Date.now() - age(mem) < ttlSec * 1000) return mem;
  const shared = await readShared<T>(env, key);
  const best = age(shared) > age(mem) ? shared : (mem ?? shared);
  if (best) memory.set(key, best);
  return best ?? null;
}

export async function writeEntry<T>(env: Env, key: string, entry: Entry<T>): Promise<void> {
  memory.set(key, entry);
  const body = JSON.stringify(entry);
  await Promise.all([
    env.YT_CACHE?.put(key, body, { expirationTtl: KEEP_SEC }).catch(() => undefined),
    caches.default
      .put(cacheUrl(key), new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${KEEP_SEC}` } }))
      .catch(() => undefined),
  ]);
}
