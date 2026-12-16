import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const num = (name: string, fallback: number, min: number) => {
  const raw = process.env[name];
  const n = raw ? Number(raw) : fallback;
  return Number.isFinite(n) && n >= min ? n : fallback;
};

// YOUTUBE_API_KEY matches the Cloudflare secret name; YT_API_KEY still works
const apiKey = (process.env.YOUTUBE_API_KEY || process.env.YT_API_KEY || '').trim();

export const config = {
  root,
  port: num('PORT', 8787, 1),
  host: process.env.HOST ?? '0.0.0.0',
  /** Server-only secret. Never sent to the browser, never logged. */
  apiKey,
  hasApiKey: apiKey.length > 0,
  channelId: process.env.YT_CHANNEL_ID ?? 'UCtQ_9aZaGvAaCeeVXLh2qnQ',
  handle: '@Milosworldus',
  apiBase: process.env.YT_API_BASE ?? 'https://www.googleapis.com/youtube/v3',
  rssBase: process.env.YT_RSS_BASE ?? 'https://www.youtube.com/feeds/videos.xml',
  cacheDir: path.resolve(root, process.env.CACHE_DIR ?? 'server/.cache'),
  distDir: path.join(root, 'dist'),
  publicDir: path.join(root, 'public'),
  /** Refresh intervals in seconds (minimums keep quota use sane). */
  interval: {
    channel: num('REFRESH_CHANNEL_SEC', 300, 5),
    uploads: num('REFRESH_UPLOADS_SEC', 300, 5),
    stats: num('REFRESH_STATS_SEC', 600, 5),
    library: num('REFRESH_LIBRARY_SEC', 3600, 5),
  },
  maxLibrary: num('MAX_LIBRARY', 600, 50),
  requestTimeoutMs: num('YT_TIMEOUT_MS', 10_000, 1000),
};

/** Remove the API key from any string before it can reach logs or clients. */
export const redact = (s: string) => (config.apiKey ? s.split(config.apiKey).join('[redacted]') : s);
