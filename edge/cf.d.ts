/**
 * Minimal Cloudflare Pages Functions types used by edge/ and functions/
 * (kept local so the project needs no extra type packages).
 */
interface CacheStorage {
  /** Cloudflare's per-data-center cache */
  readonly default: Cache;
}

interface KVNamespaceLike {
  get(key: string, type: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  /** Cloudflare Pages secret (Settings → Variables and Secrets). Never sent to the browser. */
  YOUTUBE_API_KEY?: string;
  /** older name, still accepted */
  YT_API_KEY?: string;
  YT_CHANNEL_ID?: string;
  /** optional KV namespace binding for a cache shared by all data centers */
  YT_CACHE?: KVNamespaceLike;
  /** static assets of this Pages project (provided by Cloudflare) */
  ASSETS?: { fetch(input: Request | string): Promise<Response> };
}

interface PagesContext<P extends string = string> {
  request: Request;
  env: Env;
  params: Record<P, string | string[]>;
  waitUntil(promise: Promise<unknown>): void;
  next(): Promise<Response>;
}

type PagesFunction<P extends string = string> = (context: PagesContext<P>) => Response | Promise<Response>;
