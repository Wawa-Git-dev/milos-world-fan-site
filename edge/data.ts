/**
 * Channel data for the Pages Functions API, refreshed lazily from YouTube with
 * stale-while-revalidate: a request gets the cached data immediately; when a dataset
 * is older than its TTL, one background refresh fetches new data from YouTube.
 * Visitors therefore never wait on YouTube once the cache is warm, and the quota
 * cost stays fixed (about 1 refresh per dataset per TTL per data center).
 *
 *   channel  5 min   channels.list                               1 unit
 *   uploads  5 min   newest 15 uploads + newest 50 Shorts ids    3 units
 *   stats    10 min  views/likes for the whole library           1 unit / 50 videos
 *   library  60 min  every upload id + every Shorts id           ~1 unit / 50 videos x2
 */
import type { ChannelInfo, DatasetState, DataSource, DataStatus, LiveVideo, Snapshot, VideoFilter, VideoKind, VideoPage } from '../shared/types';
import { readEntry, writeEntry, type Entry } from './cache';
import { getFeed } from './rss';
import { getChannel, getPlaylistIds, getVideos, redact, UpstreamError, type VideoDetails } from './youtube';

const DEFAULT_CHANNEL = 'UCtQ_9aZaGvAaCeeVXLh2qnQ';
const HANDLE = '@Milosworldus';
const MAX_LIBRARY = 600;
const TTL = { channel: 300, uploads: 300, stats: 600, library: 3600 } as const;
type Name = keyof typeof TTL;

export const apiKey = (env: Env) => (env.YOUTUBE_API_KEY || env.YT_API_KEY || '').trim() || undefined;
const channelId = (env: Env) => env.YT_CHANNEL_ID?.trim() || DEFAULT_CHANNEL;
const noKey = () => new UpstreamError('Subscriber and view counts need the YOUTUBE_API_KEY secret', 0, 'noKey');

interface Uploads {
  videos: VideoDetails[];
  /** ids YouTube lists in the channel's Shorts playlist (newest 50) */
  shortIds: string[];
  /** long-form ids when the data came from RSS */
  longIds: string[];
  /** from the RSS channel feed (keyless mode) */
  title?: string | null;
  joinedAt?: string | null;
}
interface Library {
  ids: string[];
  shortIds: string[];
  complete: boolean;
  shortsPlaylist: boolean;
}
type Stats = Record<string, VideoDetails>;

/* ───────────── refresh with stale-while-revalidate ───────────── */

const inflight = new Map<string, Promise<Entry<unknown>>>();

async function dataset<T>(
  ctx: PagesContext,
  name: Name,
  fetcher: (prev: T | null) => Promise<{ data: T; source: DataSource; note?: string }>,
): Promise<Entry<T>> {
  const env = ctx.env;
  const key = `${channelId(env)}:${name}`;
  const ttl = TTL[name];
  const cur = await readEntry<T>(env, key, ttl);
  const now = Date.now();
  const fresh = cur?.updatedAt && now - Date.parse(cur.updatedAt) < ttl * 1000;
  if (cur && (fresh || now < cur.retryAt)) return cur;

  let job = inflight.get(key) as Promise<Entry<T>> | undefined;
  if (!job) {
    job = (async (): Promise<Entry<T>> => {
      const attempt = new Date().toISOString();
      let next: Entry<T>;
      try {
        const r = await fetcher(cur?.data ?? null);
        next = { data: r.data, updatedAt: attempt, lastAttemptAt: attempt, error: r.note ?? null, source: r.source, retryAt: 0, failures: 0 };
      } catch (err) {
        const e = err instanceof UpstreamError ? err : new UpstreamError((err as Error).message);
        const failures = (cur?.failures ?? 0) + 1;
        const wait = e.reason === 'noKey' ? 3600 : e.isQuota ? 1800 : Math.min(900, 30 * 2 ** (failures - 1));
        next = {
          data: cur?.data ?? null,
          updatedAt: cur?.updatedAt ?? null,
          source: cur?.source ?? null,
          lastAttemptAt: attempt,
          error: redact(e.message, apiKey(env)),
          retryAt: Date.now() + wait * 1000,
          failures,
        };
      }
      await writeEntry(env, key, next);
      return next;
    })().finally(() => inflight.delete(key));
    inflight.set(key, job as Promise<Entry<unknown>>);
  }
  // stale data available: answer now, refresh in the background
  if (cur?.data) {
    ctx.waitUntil(job);
    return cur;
  }
  return job;
}

/* ───────────── fetchers ───────────── */

const playlists = (id: string) => {
  const s = id.slice(2);
  return { uploads: `UU${s}`, shorts: `UUSH${s}`, longform: `UULF${s}` };
};

async function fromRss(env: Env): Promise<Uploads> {
  const id = channelId(env);
  const pl = playlists(id);
  const [ch, shorts, longform] = await Promise.all([getFeed(`channel_id=${id}`), getFeed(`playlist_id=${pl.shorts}`), getFeed(`playlist_id=${pl.longform}`)]);
  if (!ch.videos.length && !shorts.videos.length && !longform.videos.length) throw new UpstreamError('YouTube RSS: feeds were empty', 200, 'rss');
  const merged = new Map<string, VideoDetails>();
  for (const v of [...ch.videos, ...shorts.videos, ...longform.videos]) merged.set(v.id, v);
  return { videos: [...merged.values()], shortIds: shorts.videos.map((v) => v.id), longIds: longform.videos.map((v) => v.id), title: ch.title, joinedAt: ch.published };
}

const getChannelData = (ctx: PagesContext) =>
  dataset<ChannelInfo>(ctx, 'channel', async () => {
    const key = apiKey(ctx.env);
    if (!key) throw noKey();
    return { data: await getChannel(key, channelId(ctx.env)), source: 'youtube-api' };
  });

const getUploads = (ctx: PagesContext) =>
  dataset<Uploads>(ctx, 'uploads', async () => {
    const key = apiKey(ctx.env);
    if (key) {
      try {
        const pl = playlists(channelId(ctx.env));
        const [recent, shorts] = await Promise.all([getPlaylistIds(key, pl.uploads, 15), getPlaylistIds(key, pl.shorts, 50)]);
        const videos = recent ? await getVideos(key, recent.ids) : [];
        return { data: { videos, shortIds: shorts?.ids ?? [], longIds: [] }, source: 'youtube-api' };
      } catch (err) {
        // keep new uploads flowing even when the API is down or out of quota
        const r = await fromRss(ctx.env);
        return { data: r, source: 'rss', note: `YouTube API unavailable (${redact((err as Error).message, key)}); used RSS feed` };
      }
    }
    return { data: await fromRss(ctx.env), source: 'rss' };
  });

const getLibrary = (ctx: PagesContext) =>
  dataset<Library>(ctx, 'library', async () => {
    const key = apiKey(ctx.env);
    if (!key) throw noKey();
    const pl = playlists(channelId(ctx.env));
    const [all, shorts] = await Promise.all([getPlaylistIds(key, pl.uploads, MAX_LIBRARY), getPlaylistIds(key, pl.shorts, MAX_LIBRARY)]);
    if (!all) throw new UpstreamError('YouTube API: uploads playlist not found', 404, 'notFound');
    return { data: { ids: all.ids, shortIds: shorts?.ids ?? [], complete: all.complete, shortsPlaylist: !!shorts }, source: 'youtube-api' };
  });

const getStats = (ctx: PagesContext, library: Library | null) =>
  dataset<Stats>(ctx, 'stats', async () => {
    const key = apiKey(ctx.env);
    if (!key) throw noKey();
    if (!library) throw new UpstreamError('Video library not loaded yet', 0, 'pending');
    const details = await getVideos(key, library.ids);
    return { data: Object.fromEntries(details.map((v) => [v.id, v])), source: 'youtube-api' };
  });

/* ───────────── composed view ───────────── */

interface View {
  channel: ChannelInfo | null;
  videos: LiveVideo[]; // newest first
  complete: boolean;
  status: DataStatus;
}

const state = (e: Entry<unknown> | null, name: Name): DatasetState => ({
  updatedAt: e?.updatedAt ?? null,
  lastAttemptAt: e?.lastAttemptAt ?? null,
  error: e?.error ?? null,
  source: e?.source ?? null,
  nextRefreshAt: e?.retryAt
    ? new Date(e.retryAt).toISOString()
    : e?.updatedAt
      ? new Date(Date.parse(e.updatedAt) + TTL[name] * 1000).toISOString()
      : null,
  intervalSec: TTL[name],
});

const byDate = (a: LiveVideo, b: LiveVideo) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
const byViews = (a: LiveVideo, b: LiveVideo) => (b.views ?? -1) - (a.views ?? -1);
const SHORT_MAX_SEC = 180; // only if YouTube's Shorts playlist is unavailable

export async function load(ctx: PagesContext): Promise<View> {
  const hasKey = !!apiKey(ctx.env);
  const [chE, upE, libE] = await Promise.all([
    hasKey ? getChannelData(ctx) : Promise.resolve(null),
    getUploads(ctx),
    hasKey ? getLibrary(ctx) : Promise.resolve(null),
  ]);
  const stE = hasKey ? await getStats(ctx, libE?.data ?? null) : null;

  const up = upE.data;
  const lib = libE?.data ?? null;
  const shortSet = new Set([...(lib?.shortIds ?? []), ...(up?.shortIds ?? [])]);
  const longSet = new Set(up?.longIds ?? []);
  const shortsPlaylist = !!lib?.shortsPlaylist || shortSet.size > 0;
  const kindOf = (v: VideoDetails): VideoKind =>
    shortSet.has(v.id) ? 'short' : longSet.has(v.id) || shortsPlaylist ? 'video' : v.durationSec !== null && v.durationSec <= SHORT_MAX_SEC ? 'short' : 'video';

  // library stats first, then the fresher newest-uploads details on top
  const merged = new Map<string, VideoDetails>();
  for (const v of Object.values(stE?.data ?? {})) merged.set(v.id, v);
  for (const v of up?.videos ?? []) {
    const prev = merged.get(v.id);
    merged.set(v.id, upE.source === 'rss' && prev ? { ...prev, views: v.views ?? prev.views, statsAt: v.statsAt } : { ...prev, ...v });
  }
  const videos = [...merged.values()]
    .map((v): LiveVideo => {
      const kind = kindOf(v);
      return { ...v, kind, url: kind === 'short' ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}` };
    })
    .sort(byDate)
    .slice(0, MAX_LIBRARY);

  const channel: ChannelInfo | null =
    chE?.data ??
    (up
      ? {
          id: channelId(ctx.env),
          title: up.title ?? 'Milo',
          handle: HANDLE,
          subscribers: null,
          subscribersHidden: false,
          views: null,
          videoCount: null,
          joinedAt: up.joinedAt ?? null,
          avatarUrl: null,
        }
      : null);

  const noKeyState = (name: Name): DatasetState => ({ ...state(null, name), error: 'Needs the YOUTUBE_API_KEY secret' });
  const uploadsState = state(upE, 'uploads');
  const complete = !!lib?.complete;
  return {
    channel,
    videos,
    complete,
    status: {
      mode: hasKey ? 'api' : 'rss',
      apiKeyConfigured: hasKey,
      channel: chE ? state(chE, 'channel') : noKeyState('channel'),
      uploads: uploadsState,
      // without a key, view counts come with the uploads (RSS) refresh
      stats: stE ? state(stE, 'stats') : { ...uploadsState, intervalSec: TTL.uploads },
      library: { ...(libE ? state(libE, 'library') : uploadsState), total: videos.length, complete },
      shortsDetection: shortsPlaylist ? 'youtube-playlist' : videos.length ? 'duration-heuristic' : null,
      serverTime: new Date().toISOString(),
    },
  };
}

export function snapshot(v: View): Snapshot {
  const all = v.videos;
  const weekAgo = Date.now() - 7 * 86_400_000;
  const oldest = all[all.length - 1];
  const covered = v.complete || (oldest && Date.parse(oldest.publishedAt) < weekAgo);
  return {
    channel: v.channel,
    latest: all[0] ?? null,
    latestVideo: all.find((x) => x.kind === 'video') ?? null,
    latestShort: all.find((x) => x.kind === 'short') ?? null,
    tickerTitles: [...all].sort(byViews).slice(0, 12).map((x) => x.title),
    uploadsLast7Days: covered ? all.filter((x) => Date.parse(x.publishedAt) >= weekAgo).length : null,
    status: v.status,
  };
}

export function page(v: View, filter: VideoFilter, offset: number, limit: number, q: string): VideoPage {
  const all = v.videos;
  const sets: Record<VideoFilter, LiveVideo[]> = {
    latest: all,
    popular: [...all].sort(byViews),
    shorts: all.filter((x) => x.kind === 'short'),
    videos: all.filter((x) => x.kind === 'video'),
  };
  const needle = q.trim().toLowerCase();
  const list = needle ? sets[filter].filter((x) => x.title.toLowerCase().includes(needle)) : sets[filter];
  const items = list.slice(offset, offset + limit);
  return {
    filter,
    items,
    offset,
    limit,
    total: list.length,
    hasMore: offset + items.length < list.length,
    counts: { latest: all.length, popular: all.length, shorts: sets.shorts.length, videos: sets.videos.length },
    complete: v.complete,
    status: v.status,
  };
}
