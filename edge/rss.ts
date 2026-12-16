/** Keyless fallback: YouTube's public Atom feeds (15 newest entries, with view counts; no likes/durations). */
import { fetchText, UpstreamError, type VideoDetails } from './youtube';

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&amp;/g, '&');
const pick = (xml: string, re: RegExp) => re.exec(xml)?.[1];

export interface Feed {
  title: string | null;
  /** for a channel feed: the channel's creation date */
  published: string | null;
  videos: VideoDetails[];
}

/** `param` is `playlist_id=…` or `channel_id=…` */
export async function getFeed(param: string): Promise<Feed> {
  const { status, body } = await fetchText(`https://www.youtube.com/feeds/videos.xml?${param}`, 'YouTube RSS');
  if (status === 404) return { title: null, published: null, videos: [] };
  if (status !== 200 || !body.includes('<feed')) throw new UpstreamError(`YouTube RSS: HTTP ${status}`, status, 'rss');
  const now = new Date().toISOString();
  const [head, ...entries] = body.split('<entry>');
  const videos = entries.flatMap((e) => {
    const id = pick(e, /<yt:videoId>([^<]+)<\/yt:videoId>/);
    const title = pick(e, /<title>([^<]*)<\/title>/);
    const publishedAt = pick(e, /<published>([^<]+)<\/published>/);
    if (!id || title === undefined || !publishedAt) return [];
    const views = pick(e, /<media:statistics views="(\d+)"/);
    return [{ id, title: decode(title), publishedAt, views: views !== undefined ? Number(views) : null, likes: null, durationSec: null, thumbnail: pick(e, /<media:thumbnail url="([^"]+)"/) ?? null, statsAt: now }];
  });
  const t = pick(head, /<title>([^<]*)<\/title>/);
  return { title: t !== undefined ? decode(t) : null, published: pick(head, /<published>([^<]+)<\/published>/) ?? null, videos };
}
