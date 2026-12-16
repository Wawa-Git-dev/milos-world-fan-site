// GET /api/videos?filter=latest|popular|shorts|videos&offset=0&limit=12&q=
import type { VideoFilter } from '../../shared/types';
import { guarded, json } from '../../edge/http';
import { load, page } from '../../edge/data';

const FILTERS: VideoFilter[] = ['latest', 'popular', 'shorts', 'videos'];

export const onRequest = guarded(async (ctx) => {
  const p = new URL(ctx.request.url).searchParams;
  const filter = (FILTERS as string[]).includes(p.get('filter') ?? '') ? (p.get('filter') as VideoFilter) : 'latest';
  const offset = Math.max(0, Math.floor(Number(p.get('offset')) || 0));
  const limit = Math.min(48, Math.max(1, Math.floor(Number(p.get('limit')) || 12)));
  const q = (p.get('q') ?? '').slice(0, 100);
  return json(page(await load(ctx), filter, offset, limit, q));
});
