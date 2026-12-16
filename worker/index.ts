/**
 * Cloudflare Worker entry (Workers Builds project "milos-world-fan-site").
 * /api/* runs the same handlers as the Pages Functions in functions/api; the
 * YOUTUBE_API_KEY secret arrives in `env` and is only used server-side.
 * Everything else is the static site from dist/ (see wrangler.jsonc).
 */
import { onRequest as snapshot } from '../functions/api/snapshot';
import { onRequest as videos } from '../functions/api/videos';
import { onRequest as health } from '../functions/api/health';
import { onRequest as avatar } from '../functions/api/avatar/[size]';
import { onRequest as discord } from '../functions/api/discord';
import { json } from '../edge/http';

interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: WorkerContext): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });

    const params: Record<string, string> = {};
    const context = (p: Record<string, string> = params): PagesContext =>
      ({ request, env, params: p, waitUntil: (pr) => ctx.waitUntil(pr), next: () => env.ASSETS!.fetch(request) }) as PagesContext;

    const path = url.pathname.replace(/\/+$/, '');
    if (path === '/api/snapshot') return snapshot(context());
    if (path === '/api/videos') return videos(context());
    if (path === '/api/health') return health(context());
    if (path === '/api/discord') return discord(context());
    const m = /^\/api\/avatar\/([^/]+)$/.exec(path);
    if (m) return avatar(context({ size: m[1] }) as PagesContext<'size'>);
    return json({ error: 'Not found' }, 404);
  },
};
