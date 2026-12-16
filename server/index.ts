/**
 * Milo's World backend: a single dependency-free Node server.
 *   GET /api/snapshot         channel stats + newest uploads + data status
 *   GET /api/videos           paginated library (?filter=latest|popular|shorts|videos&offset&limit&q)
 *   GET /api/avatar/:size     channel profile picture (cached, with fallbacks)
 *   GET /api/health           uptime, data freshness, quota estimate (no secrets)
 * In production it also serves the built site from dist/.
 *
 * Run: node --env-file-if-exists=.env server/index.ts   (Node 22.18+ / 24)
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import type { VideoFilter } from '../shared/types.ts';
import { config } from './config.ts';
import { fetchBytes, log, warn } from './http.ts';
import { start, stop } from './refresh.ts';
import { loadCache, page, snapshot, status, store } from './store.ts';
import { quotaUsedToday } from './youtube.ts';

const startedAt = Date.now();
const FILTERS: VideoFilter[] = ['latest', 'popular', 'shorts', 'videos'];
const AVATAR_SIZES = [128, 256, 480, 900] as const;

function send(req: IncomingMessage, res: ServerResponse, code: number, body: string | Buffer, type: string, cache: string) {
  const accepts = /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
  const compressible = /json|html|javascript|css|svg|xml|text/.test(type) && body.length > 1024;
  const payload = accepts && compressible ? gzipSync(body) : body;
  res.writeHead(code, {
    'Content-Type': type,
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
    ...(payload !== body ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
  });
  res.end(req.method === 'HEAD' ? undefined : payload);
}

const json = (req: IncomingMessage, res: ServerResponse, code: number, data: unknown, maxAge = 15) =>
  send(req, res, code, JSON.stringify(data), 'application/json; charset=utf-8', code === 200 ? `public, max-age=${maxAge}` : 'no-store');

/* ───────────── avatar ───────────── */

const avatarMem = new Map<number, { bytes: Buffer; type: string; at: number; source: string }>();

async function avatar(size: number): Promise<{ bytes: Buffer; type: string; source: string }> {
  const mem = avatarMem.get(size);
  if (mem && Date.now() - mem.at < 6 * 3600_000) return mem;

  const diskFile = path.join(config.cacheDir, `avatar-${size}.img`);
  const src = store.channel?.avatarUrl;
  if (src) {
    // yt3 URLs take a size parameter: …=s800-c-k-… → …=s{size}-c-k-…
    const url = /=s\d+/.test(src) ? src.replace(/=s\d+/, `=s${size}`) : src;
    try {
      const r = await fetchBytes(url);
      if (r.status === 200 && r.type.startsWith('image/') && r.bytes.length > 500) {
        avatarMem.set(size, { bytes: r.bytes, type: r.type, at: Date.now(), source: 'youtube' });
        await mkdir(config.cacheDir, { recursive: true });
        await writeFile(diskFile, r.bytes).catch(() => undefined);
        return { ...r, source: 'youtube' };
      }
      warn('avatar', `YouTube image responded ${r.status}`);
    } catch (err) {
      warn('avatar', `fetch failed: ${(err as Error).message}`);
    }
  }
  // last image we downloaded from YouTube
  try {
    const bytes = await readFile(diskFile);
    avatarMem.set(size, { bytes, type: 'image/jpeg', at: Date.now() - 5 * 3600_000, source: 'cache' });
    return { bytes, type: 'image/jpeg', source: 'cache' };
  } catch {
    /* fall through */
  }
  // bundled copy of the channel's profile picture
  const bundled = path.join(config.publicDir, 'assets', size === 900 ? 'milo-avatar.jpg' : `milo-avatar-${size}.jpg`);
  return { bytes: await readFile(bundled), type: 'image/jpeg', source: 'bundled' };
}

/* ───────────── static files (production) ───────────── */

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
};

async function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string) {
  const rel = path.normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
  let file = path.join(config.distDir, rel);
  if (!file.startsWith(config.distDir)) return json(req, res, 400, { error: 'bad path' });
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
  } catch {
    file = path.join(config.distDir, 'index.html'); // single-page app fallback
  }
  try {
    const body = await readFile(file);
    const hashed = /[\\/]assets[\\/].+-[A-Za-z0-9_-]{8,}\./.test(file);
    send(req, res, 200, body, MIME[path.extname(file)] ?? 'application/octet-stream', hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
  } catch {
    json(req, res, 404, { error: 'Not found. Run `npm run build` first to serve the site from this server.' });
  }
}

/* ───────────── router ───────────── */

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const p = url.pathname;
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(req, res, 405, { error: 'Method not allowed' });

    if (p === '/api/snapshot') return json(req, res, 200, snapshot());

    if (p === '/api/videos') {
      const f = (url.searchParams.get('filter') ?? 'latest') as VideoFilter;
      if (!FILTERS.includes(f)) return json(req, res, 400, { error: `filter must be one of ${FILTERS.join(', ')}` });
      const offset = Math.max(0, Math.floor(Number(url.searchParams.get('offset') ?? 0)) || 0);
      const limit = Math.min(48, Math.max(1, Math.floor(Number(url.searchParams.get('limit') ?? 12)) || 12));
      const q = (url.searchParams.get('q') ?? '').slice(0, 100);
      return json(req, res, 200, page(f, offset, limit, q));
    }

    const am = /^\/api\/avatar\/(\d+)$/.exec(p);
    if (am) {
      const size = AVATAR_SIZES.find((s) => s >= Number(am[1])) ?? 900;
      const a = await avatar(size);
      res.setHeader('X-Avatar-Source', a.source);
      return send(req, res, 200, a.bytes, a.type, `public, max-age=${a.source === 'youtube' ? 3600 : 300}`);
    }

    if (p === '/api/health') {
      return json(req, res, 200, { ok: true, uptimeSec: Math.round((Date.now() - startedAt) / 1000), quotaUnitsToday: quotaUsedToday(), status: status() }, 0);
    }

    if (p.startsWith('/api/')) return json(req, res, 404, { error: 'Unknown endpoint' });
    return serveStatic(req, res, p);
  } catch (err) {
    warn('http', `${p}: ${(err as Error).message}`);
    if (!res.headersSent) json(req, res, 500, { error: 'Internal error' });
  }
});

await loadCache();
server.listen(config.port, config.host, () => log('server', `listening on http://localhost:${config.port}`));
void start();

const shutdown = () => {
  stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
