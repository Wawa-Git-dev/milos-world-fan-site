// GET /api/discord: public member / online counts for the Milo's World Discord invite.
// Uses Discord's public invite endpoint (no token). Cached at the edge for 10 minutes,
// and only the server name and two counts are passed on.
import { guarded, json } from '../../edge/http';

export const DISCORD_INVITE = '4JUJs9q365';

interface Invite {
  guild?: { name?: string };
  approximate_member_count?: number;
  approximate_presence_count?: number;
}

export const onRequest = guarded(async () => {
  const res = await fetch(`https://discord.com/api/v10/invites/${DISCORD_INVITE}?with_counts=true`, {
    headers: { 'User-Agent': 'milos-world-fan-site' },
    cf: { cacheTtl: 600, cacheEverything: true },
    signal: AbortSignal.timeout(8000),
  } as RequestInit);
  if (!res.ok) return json({ error: 'Discord invite unavailable' }, res.status === 404 ? 404 : 503);
  const j = (await res.json()) as Invite;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return json(
    {
      name: j.guild?.name ?? null,
      members: n(j.approximate_member_count),
      online: n(j.approximate_presence_count),
      updatedAt: new Date().toISOString(),
    },
    200,
    300,
  );
});
