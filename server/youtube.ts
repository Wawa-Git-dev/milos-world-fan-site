/**
 * Minimal YouTube Data API v3 client. Only read-only, API-key endpoints:
 *   channels.list      1 quota unit
 *   playlistItems.list 1 quota unit / page of 50
 *   videos.list        1 quota unit / 50 ids
 */
import type { ChannelInfo, LiveVideo } from '../shared/types.ts';
import { config } from './config.ts';
import { fetchText, UpstreamError } from './http.ts';

let unitsToday = 0;
let unitsDay = new Date().toISOString().slice(0, 10);
export const quotaUsedToday = () => {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== unitsDay) {
    unitsDay = d;
    unitsToday = 0;
  }
  return unitsToday;
};

async function call<T>(endpoint: string, params: Record<string, string>): Promise<T> {
  if (!config.hasApiKey) throw new UpstreamError('YouTube API key not configured', 0, 'noKey');
  const qs = new URLSearchParams({ ...params, key: config.apiKey });
  quotaUsedToday();
  unitsToday += 1;
  const { status, body } = await fetchText(`${config.apiBase}/${endpoint}?${qs}`, `YouTube API ${endpoint}`);
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw new UpstreamError(`YouTube API ${endpoint}: invalid JSON (HTTP ${status})`, status, 'badJson');
  }
  if (status !== 200) {
    const e = (json as { error?: { message?: string; errors?: { reason?: string }[] } }).error;
    const reason = e?.errors?.[0]?.reason ?? 'error';
    throw new UpstreamError(`YouTube API ${endpoint}: HTTP ${status} ${reason}`, status, reason);
  }
  return json as T;
}

interface Thumbs {
  [k: string]: { url: string; width?: number; height?: number } | undefined;
}
const bestThumb = (t?: Thumbs) => t?.maxres?.url ?? t?.standard?.url ?? t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? null;
const n = (s?: string) => (s === undefined || s === null || s === '' ? null : Number.isFinite(Number(s)) ? Number(s) : null);

/** ISO 8601 duration (PT1H2M3S) → seconds */
export function parseDuration(iso?: string): number | null {
  if (!iso) return null;
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return null;
  return (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + (+(m[4] ?? 0));
}

export async function getChannel(channelId: string): Promise<{ info: ChannelInfo; uploadsPlaylist: string }> {
  type R = {
    items?: {
      id: string;
      snippet: { title: string; customUrl?: string; publishedAt?: string; thumbnails?: Thumbs };
      statistics: { subscriberCount?: string; hiddenSubscriberCount?: boolean; viewCount?: string; videoCount?: string };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }[];
  };
  const r = await call<R>('channels', { part: 'snippet,statistics,contentDetails', id: channelId });
  const c = r.items?.[0];
  if (!c) throw new UpstreamError('YouTube API channels: channel not found', 404, 'notFound');
  const hidden = !!c.statistics.hiddenSubscriberCount;
  return {
    info: {
      id: c.id,
      title: c.snippet.title,
      handle: c.snippet.customUrl ?? null,
      subscribers: hidden ? null : n(c.statistics.subscriberCount),
      subscribersHidden: hidden,
      views: n(c.statistics.viewCount),
      videoCount: n(c.statistics.videoCount),
      joinedAt: c.snippet.publishedAt ?? null,
      avatarUrl: c.snippet.thumbnails?.high?.url ?? c.snippet.thumbnails?.medium?.url ?? c.snippet.thumbnails?.default?.url ?? null,
    },
    uploadsPlaylist: c.contentDetails?.relatedPlaylists?.uploads ?? `UU${channelId.slice(2)}`,
  };
}

/** Video IDs from a playlist, newest first. `maxItems` caps paging. */
export async function getPlaylistIds(playlistId: string, maxItems: number): Promise<{ ids: string[]; complete: boolean }> {
  type R = { nextPageToken?: string; items?: { contentDetails?: { videoId?: string } }[] };
  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const r = await call<R>('playlistItems', {
      part: 'contentDetails',
      playlistId,
      maxResults: String(Math.min(50, maxItems - ids.length)),
      ...(pageToken ? { pageToken } : {}),
    });
    for (const it of r.items ?? []) if (it.contentDetails?.videoId) ids.push(it.contentDetails.videoId);
    pageToken = r.nextPageToken;
  } while (pageToken && ids.length < maxItems);
  return { ids, complete: !pageToken };
}

/** Full details for up to any number of IDs, batched 50 per request. */
export async function getVideos(ids: string[]): Promise<Omit<LiveVideo, 'kind'>[]> {
  type R = {
    items?: {
      id: string;
      snippet: { title: string; publishedAt: string; thumbnails?: Thumbs; liveBroadcastContent?: string };
      contentDetails?: { duration?: string };
      statistics?: { viewCount?: string; likeCount?: string };
      status?: { privacyStatus?: string };
    }[];
  };
  const out: Omit<LiveVideo, 'kind'>[] = [];
  const now = new Date().toISOString();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    const r = await call<R>('videos', { part: 'snippet,contentDetails,statistics,status', id: batch.join(','), maxResults: '50' });
    for (const v of r.items ?? []) {
      if (v.status?.privacyStatus && v.status.privacyStatus !== 'public') continue;
      out.push({
        id: v.id,
        title: v.snippet.title,
        publishedAt: v.snippet.publishedAt,
        views: n(v.statistics?.viewCount),
        likes: n(v.statistics?.likeCount), // absent when the creator hides likes
        durationSec: parseDuration(v.contentDetails?.duration),
        thumbnail: bestThumb(v.snippet.thumbnails),
        url: `https://www.youtube.com/watch?v=${v.id}`,
        statsAt: now,
      });
    }
  }
  return out;
}
