/**
 * YouTube Data API v3 client for Cloudflare Pages Functions.
 * The API key is passed in from context.env and never leaves the server:
 * error messages never include URLs, and any stray copy of the key is redacted.
 *   channels.list 1 unit · playlistItems.list 1 unit/page · videos.list 1 unit/50 ids
 */
import type { ChannelInfo, LiveVideo } from '../shared/types';

const API = 'https://www.googleapis.com/youtube/v3';
const TIMEOUT_MS = 10_000;

export class UpstreamError extends Error {
  status: number;
  reason: string;
  constructor(message: string, status = 0, reason = 'error') {
    super(message);
    this.status = status;
    this.reason = reason;
  }
  get isQuota() {
    return this.status === 403 && /quota|rateLimit/i.test(this.reason);
  }
}

/** quota units used by this worker instance (an estimate: Cloudflare runs many instances) */
export let unitsThisInstance = 0;

export const redact = (s: string, key: string | undefined) => (key ? s.split(key).join('[redacted]') : s);

export async function fetchText(url: string, label: string): Promise<{ status: number; body: string }> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: 'application/json, application/atom+xml' } });
    return { status: r.status, body: await r.text() };
  } catch (err) {
    const timedOut = (err as Error).name === 'TimeoutError' || (err as Error).name === 'AbortError';
    throw new UpstreamError(`${label}: ${timedOut ? 'request timed out' : 'network error'}`, 0, timedOut ? 'timeout' : 'network');
  }
}

async function call<T>(key: string, endpoint: string, params: Record<string, string>): Promise<T> {
  unitsThisInstance += 1;
  const qs = new URLSearchParams({ ...params, key });
  const { status, body } = await fetchText(`${API}/${endpoint}?${qs}`, `YouTube API ${endpoint}`);
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw new UpstreamError(`YouTube API ${endpoint}: invalid response (HTTP ${status})`, status, 'badJson');
  }
  if (status !== 200) {
    const reason = (json as { error?: { errors?: { reason?: string }[] } }).error?.errors?.[0]?.reason ?? 'error';
    throw new UpstreamError(`YouTube API ${endpoint}: HTTP ${status} ${reason}`, status, reason);
  }
  return json as T;
}

interface Thumbs {
  [k: string]: { url: string } | undefined;
}
const bestThumb = (t?: Thumbs) => t?.maxres?.url ?? t?.standard?.url ?? t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? null;
const num = (s?: string) => (s === undefined || s === null || s === '' || !Number.isFinite(Number(s)) ? null : Number(s));

export function parseDuration(iso?: string): number | null {
  const m = iso ? /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso) : null;
  if (!m) return null;
  return +(m[1] ?? 0) * 86400 + +(m[2] ?? 0) * 3600 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0);
}

export async function getChannel(key: string, channelId: string): Promise<ChannelInfo> {
  type R = {
    items?: {
      id: string;
      snippet: { title: string; customUrl?: string; publishedAt?: string; thumbnails?: Thumbs };
      statistics: { subscriberCount?: string; hiddenSubscriberCount?: boolean; viewCount?: string; videoCount?: string };
    }[];
  };
  const r = await call<R>(key, 'channels', { part: 'snippet,statistics', id: channelId });
  const c = r.items?.[0];
  if (!c) throw new UpstreamError('YouTube API channels: channel not found', 404, 'notFound');
  const hidden = !!c.statistics.hiddenSubscriberCount;
  return {
    id: c.id,
    title: c.snippet.title,
    handle: c.snippet.customUrl ?? null,
    subscribers: hidden ? null : num(c.statistics.subscriberCount),
    subscribersHidden: hidden,
    views: num(c.statistics.viewCount),
    videoCount: num(c.statistics.videoCount),
    joinedAt: c.snippet.publishedAt ?? null,
    avatarUrl: c.snippet.thumbnails?.high?.url ?? c.snippet.thumbnails?.medium?.url ?? c.snippet.thumbnails?.default?.url ?? null,
  };
}

/** Video IDs of a playlist, newest first. Returns null when the playlist doesn't exist. */
export async function getPlaylistIds(key: string, playlistId: string, maxItems: number): Promise<{ ids: string[]; complete: boolean } | null> {
  type R = { nextPageToken?: string; items?: { contentDetails?: { videoId?: string } }[] };
  const ids: string[] = [];
  let pageToken: string | undefined;
  try {
    do {
      const r = await call<R>(key, 'playlistItems', {
        part: 'contentDetails',
        playlistId,
        maxResults: String(Math.min(50, maxItems - ids.length)),
        ...(pageToken ? { pageToken } : {}),
      });
      for (const it of r.items ?? []) if (it.contentDetails?.videoId) ids.push(it.contentDetails.videoId);
      pageToken = r.nextPageToken;
    } while (pageToken && ids.length < maxItems);
  } catch (err) {
    if (err instanceof UpstreamError && (err.status === 404 || err.reason === 'playlistNotFound')) return null;
    throw err;
  }
  return { ids, complete: !pageToken };
}

export type VideoDetails = Omit<LiveVideo, 'kind' | 'url'>;

/** Full public details for any number of IDs, 50 per request. Private/removed videos are skipped. */
export async function getVideos(key: string, ids: string[]): Promise<VideoDetails[]> {
  type R = {
    items?: {
      id: string;
      snippet: { title: string; publishedAt: string; thumbnails?: Thumbs };
      contentDetails?: { duration?: string };
      statistics?: { viewCount?: string; likeCount?: string };
      status?: { privacyStatus?: string };
    }[];
  };
  const now = new Date().toISOString();
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += 50) batches.push(ids.slice(i, i + 50));
  const results = await Promise.all(
    batches.map((b) => call<R>(key, 'videos', { part: 'snippet,contentDetails,statistics,status', id: b.join(','), maxResults: '50' })),
  );
  return results.flatMap((r) =>
    (r.items ?? [])
      .filter((v) => !v.status?.privacyStatus || v.status.privacyStatus === 'public')
      .map((v) => ({
        id: v.id,
        title: v.snippet.title,
        publishedAt: v.snippet.publishedAt,
        views: num(v.statistics?.viewCount),
        likes: num(v.statistics?.likeCount), // absent when the creator hides likes
        durationSec: parseDuration(v.contentDetails?.duration),
        thumbnail: bestThumb(v.snippet.thumbnails),
        statsAt: now,
      })),
  );
}
