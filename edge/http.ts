/** Small response helpers for the Pages Functions API. */
export const json = (data: unknown, status = 200, maxAge = 15) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? `public, max-age=${maxAge}` : 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

/** Never let an exception turn into Cloudflare's HTML error page: the frontend expects JSON. */
export const guarded =
  <P extends string>(fn: PagesFunction<P>): PagesFunction<P> =>
  async (ctx) => {
    if (ctx.request.method !== 'GET' && ctx.request.method !== 'HEAD') return json({ error: 'Method not allowed' }, 405);
    try {
      return await fn(ctx);
    } catch (err) {
      const key = ctx.env.YOUTUBE_API_KEY || ctx.env.YT_API_KEY;
      const msg = (err as Error).message ?? 'error';
      console.error('[api]', key ? msg.split(key).join('[redacted]') : msg);
      return json({ error: 'Data temporarily unavailable' }, 503);
    }
  };
