// GET /api/health: data freshness and mode (never any secret)
import { guarded, json } from '../../edge/http';
import { apiKey, load } from '../../edge/data';
import { unitsThisInstance } from '../../edge/youtube';

export const onRequest = guarded(async (ctx) => {
  const v = await load(ctx);
  return json(
    {
      ok: true,
      runtime: 'cloudflare-pages-functions',
      apiKeyConfigured: !!apiKey(ctx.env),
      sharedCache: ctx.env.YT_CACHE ? 'kv' : 'cache-api',
      videos: v.videos.length,
      quotaUnitsThisInstance: unitsThisInstance,
      status: v.status,
    },
    200,
    0,
  );
});
