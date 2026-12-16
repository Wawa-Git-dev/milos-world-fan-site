/**
 * In-memory store of the latest good YouTube data, mirrored to disk so a restart
 * (or a YouTube outage) still serves the most recent real data.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ChannelInfo, DatasetState, DataStatus, LiveVideo, Snapshot, VideoFilter, VideoPage } from '../shared/types.ts';
import { config } from './config.ts';
import { log, warn } from './http.ts';

export type DatasetName = 'channel' | 'uploads' | 'stats' | 'library';

interface Persisted {
  version: 1;
  channelId: string;
  channel: ChannelInfo | null;
  videos: LiveVideo[];
  libraryComplete: boolean;
  shortsDetection: DataStatus['shortsDetection'];
  datasets: Record<DatasetName, Pick<DatasetState, 'updatedAt' | 'source'>>;
}

const emptyDataset = (intervalSec: number): DatasetState => ({
  updatedAt: null,
  lastAttemptAt: null,
  error: null,
  source: null,
  nextRefreshAt: null,
  intervalSec,
});

const CACHE_FILE = path.join(config.cacheDir, 'youtube-cache.json');

export const store = {
  channel: null as ChannelInfo | null,
  videos: new Map<string, LiveVideo>(),
  libraryComplete: false,
  shortsDetection: null as DataStatus['shortsDetection'],
  datasets: {
    channel: emptyDataset(config.interval.channel),
    uploads: emptyDataset(config.interval.uploads),
    stats: emptyDataset(config.interval.stats),
    library: emptyDataset(config.interval.library),
  } as Record<DatasetName, DatasetState>,
};

/* ───────────── persistence ───────────── */

let saveTimer: NodeJS.Timeout | null = null;

export function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    const data: Persisted = {
      version: 1,
      channelId: config.channelId,
      channel: store.channel,
      videos: [...store.videos.values()],
      libraryComplete: store.libraryComplete,
      shortsDetection: store.shortsDetection,
      datasets: Object.fromEntries(
        Object.entries(store.datasets).map(([k, d]) => [k, { updatedAt: d.updatedAt, source: d.source }]),
      ) as Persisted['datasets'],
    };
    try {
      await mkdir(config.cacheDir, { recursive: true });
      const tmp = `${CACHE_FILE}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(data));
      await rename(tmp, CACHE_FILE); // atomic replace: a crash never leaves a half-written cache
    } catch (err) {
      warn('cache', `could not write cache: ${(err as Error).message}`);
    }
  }, 250);
}

export async function loadCache() {
  try {
    const data = JSON.parse(await readFile(CACHE_FILE, 'utf8')) as Persisted;
    if (data.version !== 1 || data.channelId !== config.channelId) return;
    store.channel = data.channel;
    store.videos = new Map(data.videos.map((v) => [v.id, v]));
    store.libraryComplete = data.libraryComplete;
    store.shortsDetection = data.shortsDetection;
    for (const k of Object.keys(store.datasets) as DatasetName[]) {
      store.datasets[k].updatedAt = data.datasets[k]?.updatedAt ?? null;
      store.datasets[k].source = data.datasets[k]?.source ?? null;
    }
    log('cache', `loaded ${store.videos.size} videos from disk cache`);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') warn('cache', `ignoring unreadable cache: ${(err as Error).message}`);
  }
}

/* ───────────── mutations ───────────── */

export function upsertVideos(list: LiveVideo[], { fromRss = false } = {}) {
  for (const v of list) {
    const prev = store.videos.get(v.id);
    store.videos.set(v.id, {
      ...prev,
      ...v,
      // RSS has no likes or durations: keep what the API reported earlier.
      // From the API, a missing like count means likes are hidden, so null is correct.
      likes: fromRss ? (prev?.likes ?? null) : v.likes,
      durationSec: v.durationSec ?? prev?.durationSec ?? null,
      thumbnail: v.thumbnail ?? prev?.thumbnail ?? null,
    });
  }
  // keep the newest N
  if (store.videos.size > config.maxLibrary) {
    const sorted = sortedByDate().slice(config.maxLibrary);
    for (const v of sorted) store.videos.delete(v.id);
  }
}

/* ───────────── queries ───────────── */

const byDate = (a: LiveVideo, b: LiveVideo) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
const byViews = (a: LiveVideo, b: LiveVideo) => (b.views ?? -1) - (a.views ?? -1);
export const sortedByDate = () => [...store.videos.values()].sort(byDate);

export function status(): DataStatus {
  return {
    mode: config.hasApiKey ? 'api' : 'rss',
    apiKeyConfigured: config.hasApiKey,
    channel: { ...store.datasets.channel },
    uploads: { ...store.datasets.uploads },
    // in RSS mode view counts are refreshed by the uploads job
    stats: config.hasApiKey
      ? { ...store.datasets.stats }
      : { ...store.datasets.stats, nextRefreshAt: store.datasets.uploads.nextRefreshAt, intervalSec: store.datasets.uploads.intervalSec },
    library: { ...store.datasets.library, total: store.videos.size, complete: store.libraryComplete },
    shortsDetection: store.shortsDetection,
    serverTime: new Date().toISOString(),
  };
}

export function snapshot(): Snapshot {
  const all = sortedByDate();
  const latest = all[0] ?? null;
  const weekAgo = Date.now() - 7 * 86_400_000;
  const oldest = all[all.length - 1];
  // Only count the 7-day window when our data reaches back past it.
  const covered = store.libraryComplete || (oldest && Date.parse(oldest.publishedAt) < weekAgo);
  return {
    channel: store.channel,
    latest,
    latestVideo: all.find((v) => v.kind === 'video') ?? null,
    latestShort: all.find((v) => v.kind === 'short') ?? null,
    tickerTitles: [...all].sort(byViews).slice(0, 12).map((v) => v.title),
    uploadsLast7Days: covered ? all.filter((v) => Date.parse(v.publishedAt) >= weekAgo).length : null,
    status: status(),
  };
}

export function page(filter: VideoFilter, offset: number, limit: number, q: string): VideoPage {
  const all = sortedByDate();
  const sets: Record<VideoFilter, LiveVideo[]> = {
    latest: all,
    popular: [...all].sort(byViews),
    shorts: all.filter((v) => v.kind === 'short'),
    videos: all.filter((v) => v.kind === 'video'),
  };
  const needle = q.trim().toLowerCase();
  const list = needle ? sets[filter].filter((v) => v.title.toLowerCase().includes(needle)) : sets[filter];
  const items = list.slice(offset, offset + limit);
  return {
    filter,
    items,
    offset,
    limit,
    total: list.length,
    hasMore: offset + items.length < list.length,
    counts: { latest: sets.latest.length, popular: sets.popular.length, shorts: sets.shorts.length, videos: sets.videos.length },
    complete: store.libraryComplete,
    status: status(),
  };
}
