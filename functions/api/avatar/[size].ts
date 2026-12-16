// GET /api/avatar/:size: the channel's current profile picture, with the bundled copy as fallback
import { guarded } from '../../../edge/http';
import { load } from '../../../edge/data';

const SIZES = [128, 256, 480, 900];
const bundled = (size: number) => `/assets/${size === 900 ? 'milo-avatar.jpg' : `milo-avatar-${size}.jpg`}`;

export const onRequest = guarded<'size'>(async (ctx) => {
  const asked = Number(ctx.params.size);
  const size = SIZES.includes(asked) ? asked : 256;
  const src = (await load(ctx)).channel?.avatarUrl;
  if (src) {
    // yt3 URLs take a size parameter: …=s800-c-k-… → …=s{size}-c-k-…
    const url = /=s\d+/.test(src) ? src.replace(/=s\d+/, `=s${size}`) : src;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000), cf: { cacheTtl: 21_600, cacheEverything: true } } as RequestInit);
      const type = r.headers.get('content-type') ?? '';
      if (r.ok && type.startsWith('image/')) {
        return new Response(r.body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=21600', 'X-Avatar-Source': 'youtube' } });
      }
    } catch {
      /* use the bundled copy */
    }
  }
  const asset = ctx.env.ASSETS ? await ctx.env.ASSETS.fetch(new URL(bundled(size), ctx.request.url).toString()) : null;
  if (asset?.ok) return new Response(asset.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'X-Avatar-Source': 'bundled' } });
  return Response.redirect(new URL(bundled(size), ctx.request.url).toString(), 302);
});
