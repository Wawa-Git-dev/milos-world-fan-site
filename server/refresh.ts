/**
 * Scheduled refresh jobs. Visitors never trigger YouTube requests: the browser only
 * reads this server's cache, and these jobs are the only thing calling YouTube.
 *
 * API mode quota estimate (default intervals, ~280 uploads):
 *   channel  every 5 min  · 1 unit             ≈  288/day
 *   uploads  every 5 min  · 3 units            ≈  864/day
 *   stats    every 10 min · 1 unit / 50 videos ≈  864/day
 *   library  every 60 min · ~13 units          ≈  312/day
 *   total ≈ 2,300 of the default 10,000 units/day
 */
import type { DataSource, LiveVideo, VideoKind } from '../shared/types.ts';
import { config } from './config.ts';
import { log, UpstreamError, warn } from './http.ts';
import { getFeed, type RssVideo } from './rss.ts';
import { scheduleSave, sortedByDate, store, upsertVideos, type DatasetName } from './store.ts';
import { getChannel, getPlaylistIds, getVideos, quotaUsedToday } from './youtube.ts';

const suffix = config.channelId.slice(2);
const PL = { uploads: `UU${suffix}`, shorts: `UUSH${suffix}`, longform: `UULF${suffix}` };
const SHORT_MAX_SEC = 180; // only used if YouTube's Shorts playlist is unavailable

let shortIds = new Set<string>();

interface Result {
  source: DataSource;
  /** non-fatal problem, e.g. the API failed but RSS worked */
  note?: string;
}

/* ───────────── helpers ───────────── */

/** Shorts playlist; returns null when YouTube doesn't expose it (then fall back to duration). */
async function fetchShortIds(max: number): Promise<{ ids: string[]; complete: boolean } | null> {
  try {
    return await getPlaylistIds(PL.shorts, max);
  } catch (err) {
    if (err instanceof UpstreamError && (err.status === 404 || err.reason === 'playlistNotFound')) return null;
    throw err;
  }
}

function classify(v: Omit<LiveVideo, 'kind'>): VideoKind {
  if (store.shortsDetection === 'youtube-playlist') return shortIds.has(v.id) ? 'short' : 'video';
  return v.durationSec !== null && v.durationSec <= SHORT_MAX_SEC ? 'short' : 'video';
}

function withShortsUrl(v: LiveVideo): LiveVideo {
  return v.kind === 'short' ? { ...v, url: `https://www.youtube.com/shorts/${v.id}` } : { ...v, url: `https://www.youtube.com/watch?v=${v.id}` };
}

/** Keyless path: three Atom feeds give newest uploads, Shorts and long-form videos with views. */
async function refreshFromRss(): Promise<number> {
  const [channelFeed, shortsFeed, longFeed] = await Promise.all([
    getFeed(`channel_id=${config.channelId}`),
    getFeed(`playlist_id=${PL.shorts}`),
    getFeed(`playlist_id=${PL.longform}`),
  ]);
  const [uploads, shorts, longform] = [channelFeed.videos, shortsFeed.videos, longFeed.videos];
  if (uploads.length === 0 && shorts.length === 0 && longform.length === 0) {
    throw new UpstreamError('YouTube RSS: feeds were empty', 200, 'rss');
  }
  // Keyless mode only: the channel feed carries the name and creation date, but no counts.
  if (!config.hasApiKey) {
    store.channel = {
      id: config.channelId,
      title: channelFeed.title ?? store.channel?.title ?? 'Milo',
      handle: config.handle,
      subscribers: null,
      subscribersHidden: false,
      views: null,
      videoCount: null,
      joinedAt: channelFeed.published ?? store.channel?.joinedAt ?? null,
      avatarUrl: null,
    };
  }
  const shortSet = new Set(shorts.map((v) => v.id));
  const longSet = new Set(longform.map((v) => v.id));
  const merged = new Map<string, RssVideo>();
  for (const v of [...uploads, ...shorts, ...longform]) merged.set(v.id, v);
  const list: LiveVideo[] = [...merged.values()].map((v) => {
    const prevKind = store.videos.get(v.id)?.kind;
    const kind: VideoKind = shortSet.has(v.id) ? 'short' : longSet.has(v.id) ? 'video' : (prevKind ?? 'video');
    return withShortsUrl({ ...v, kind });
  });
  for (const id of shortSet) shortIds.add(id);
  store.shortsDetection ??= 'youtube-playlist';
  upsertVideos(list, { fromRss: true });
  return list.length;
}

/* ───────────── jobs ───────────── */

const jobs: Record<DatasetName, () => Promise<Result>> = {
  async channel() {
    if (!config.hasApiKey) throw new UpstreamError('Subscriber and view counts need a YouTube Data API key (YOUTUBE_API_KEY)', 0, 'noKey');
    const { info } = await getChannel(config.channelId);
    const prev = store.channel;
    store.channel = info;
    if (prev && (prev.subscribers !== info.subscribers || prev.views !== info.views)) {
      log('channel', `subscribers ${prev.subscribers} → ${info.subscribers}, views ${prev.views} → ${info.views}`);
    }
    return { source: 'youtube-api' };
  },

  async uploads() {
    if (!config.hasApiKey) {
      const n = await refreshFromRss();
      markFresh('stats', 'rss'); // RSS refresh also updates view counts
      log('uploads', `RSS: ${n} recent uploads, newest "${sortedByDate()[0]?.title ?? '-'}"`);
      return { source: 'rss' };
    }
    try {
      const before = new Set(store.videos.keys());
      const [{ ids }, shorts] = await Promise.all([getPlaylistIds(PL.uploads, 15), fetchShortIds(50)]);
      if (shorts) {
        store.shortsDetection = 'youtube-playlist';
        for (const id of shorts.ids) shortIds.add(id);
      } else store.shortsDetection = 'duration-heuristic';
      const details = await getVideos(ids);
      upsertVideos(details.map((v) => withShortsUrl({ ...v, kind: classify(v) })));
      const fresh = details.filter((v) => !before.has(v.id));
      if (fresh.length) log('uploads', `new upload(s): ${fresh.map((v) => `"${v.title}"`).join(', ')}`);
      return { source: 'youtube-api' };
    } catch (err) {
      // Keep new uploads flowing even if the API is down or out of quota.
      warn('uploads', `API failed (${(err as Error).message}); trying RSS`);
      await refreshFromRss();
      return { source: 'rss', note: `YouTube API unavailable (${(err as Error).message}); used RSS feed` };
    }
  },

  async stats() {
    if (!config.hasApiKey) {
      await refreshFromRss();
      return { source: 'rss' };
    }
    const ids = [...store.videos.keys()];
    if (ids.length === 0) return { source: 'youtube-api' };
    const details = await getVideos(ids);
    const returned = new Set(details.map((v) => v.id));
    upsertVideos(details.map((v) => withShortsUrl({ ...v, kind: store.videos.get(v.id)?.kind ?? classify(v) })));
    // videos that vanished (deleted / made private) are removed
    for (const id of ids) if (!returned.has(id)) store.videos.delete(id);
    return { source: 'youtube-api' };
  },

  async library() {
    if (!config.hasApiKey) throw new UpstreamError('Full library needs a YouTube Data API key (YOUTUBE_API_KEY)', 0, 'noKey');
    const [uploads, shorts] = await Promise.all([getPlaylistIds(PL.uploads, config.maxLibrary), fetchShortIds(config.maxLibrary)]);
    if (shorts) {
      store.shortsDetection = 'youtube-playlist';
      shortIds = new Set(shorts.ids);
    } else store.shortsDetection = 'duration-heuristic';
    const details = await getVideos(uploads.ids);
    const keep = new Set(details.map((v) => v.id));
    for (const id of [...store.videos.keys()]) if (!keep.has(id)) store.videos.delete(id);
    upsertVideos(details.map((v) => withShortsUrl({ ...v, kind: classify(v) })));
    store.libraryComplete = uploads.complete;
    markFresh('stats', 'youtube-api');
    log('library', `${details.length} uploads (${[...store.videos.values()].filter((v) => v.kind === 'short').length} Shorts), quota used today ≈ ${quotaUsedToday()} units`);
    return { source: 'youtube-api' };
  },
};

/* ───────────── scheduler ───────────── */

const timers: Partial<Record<DatasetName, NodeJS.Timeout>> = {};
const fails: Record<DatasetName, number> = { channel: 0, uploads: 0, stats: 0, library: 0 };
const running: Partial<Record<DatasetName, Promise<void>>> = {};

function markFresh(name: DatasetName, source: DataSource) {
  const d = store.datasets[name];
  d.updatedAt = new Date().toISOString();
  d.source = source;
  d.error = null;
}

function schedule(name: DatasetName, delaySec: number) {
  clearTimeout(timers[name]);
  store.datasets[name].nextRefreshAt = new Date(Date.now() + delaySec * 1000).toISOString();
  timers[name] = setTimeout(() => void run(name), delaySec * 1000);
}

export function run(name: DatasetName): Promise<void> {
  if (running[name]) return running[name]!;
  const p = (async () => {
    const d = store.datasets[name];
    d.lastAttemptAt = new Date().toISOString();
    let next = config.interval[name];
    try {
      const r = await jobs[name]();
      markFresh(name, r.source);
      d.error = r.note ?? null;
      fails[name] = 0;
    } catch (err) {
      const e = err as UpstreamError;
      d.error = e.message;
      if (e.reason === 'noKey') {
        next = 3600; // nothing will change until the server restarts with a key
      } else {
        fails[name] += 1;
        // retry sooner than the normal interval, backing off: 30s, 60s, 120s … max 15 min
        next = e.isQuota ? 1800 : Math.min(config.interval[name], 30 * 2 ** (fails[name] - 1), 900);
        warn(name, `${e.message}; keeping last good data, retrying in ${next}s`);
      }
    } finally {
      scheduleSave();
      schedule(name, next);
      delete running[name];
    }
  })();
  running[name] = p;
  return p;
}

export async function start() {
  log('server', config.hasApiKey ? 'YouTube Data API key found: live API mode' : 'No YOUTUBE_API_KEY: keyless RSS mode (no subscriber/view counts)');
  // Initial pass, in order, so the first page view already has data.
  await run('channel');
  if (config.hasApiKey && !store.libraryComplete) await run('library');
  await run('uploads');
  if (config.hasApiKey) schedule('stats', config.interval.stats);
  else store.datasets.stats.nextRefreshAt = store.datasets.uploads.nextRefreshAt;
  if (config.hasApiKey && !timers.library) schedule('library', config.interval.library);
}

export function stop() {
  for (const t of Object.values(timers)) clearTimeout(t);
}
