/**
 * Keyless fallback: YouTube's public Atom feeds.
 *  - feeds/videos.xml?playlist_id=UU<id>   newest 15 uploads (any kind)
 *  - feeds/videos.xml?playlist_id=UUSH<id> newest 15 Shorts
 *  - feeds/videos.xml?playlist_id=UULF<id> newest 15 long-form videos
 * Feeds include title, publish date, thumbnail and view count, but no likes,
 * durations or subscriber counts.
 */
import type { LiveVideo } from '../shared/types.ts';
import { config } from './config.ts';
import { fetchText, UpstreamError } from './http.ts';

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, '&');

const pick = (xml: string, re: RegExp) => re.exec(xml)?.[1];

export type RssVideo = Omit<LiveVideo, 'kind'>;

export interface Feed {
  /** feed-level <title> (channel name for channel feeds) */
  title: string | null;
  /** feed-level <published>: for a channel feed this is the channel's creation date */
  published: string | null;
  videos: RssVideo[];
}

/** `param` is `playlist_id=…` or `channel_id=…` */
export async function getFeed(param: string): Promise<Feed> {
  const { status, body } = await fetchText(`${config.rssBase}?${param}`, 'YouTube RSS');
  if (status === 404) return { title: null, published: null, videos: [] }; // e.g. channel has no Shorts
  if (status !== 200) throw new UpstreamError(`YouTube RSS: HTTP ${status}`, status, 'rss');
  if (!body.includes('<feed')) throw new UpstreamError('YouTube RSS: unexpected response', status, 'rss');

  const now = new Date().toISOString();
  const [head, ...entries] = body.split('<entry>');
  const feedTitle = pick(head, /<title>([^<]*)<\/title>/);
  const videos = entries.flatMap((e) => {
    const id = pick(e, /<yt:videoId>([^<]+)<\/yt:videoId>/);
    const title = pick(e, /<title>([^<]*)<\/title>/);
    const publishedAt = pick(e, /<published>([^<]+)<\/published>/);
    if (!id || title === undefined || !publishedAt) return [];
    const views = pick(e, /<media:statistics views="(\d+)"/);
    return [
      {
        id,
        title: decode(title),
        publishedAt,
        views: views !== undefined ? Number(views) : null,
        likes: null,
        durationSec: null,
        thumbnail: pick(e, /<media:thumbnail url="([^"]+)"/) ?? null,
        url: `https://www.youtube.com/watch?v=${id}`,
        statsAt: now,
      },
    ];
  });
  return { title: feedTitle !== undefined ? decode(feedTitle) : null, published: pick(head, /<published>([^<]+)<\/published>/) ?? null, videos };
}
