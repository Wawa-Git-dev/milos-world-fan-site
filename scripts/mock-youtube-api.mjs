// TEST FIXTURE ONLY. Never used in production.
// A local stand-in for the YouTube Data API v3 so the API code path, failures and
// cache fallbacks can be tested without a real key. Video IDs, titles, dates and views are
// seeded from the channel's real public RSS feeds; subscriber/view totals and like counts
// are test values you set through the control endpoint.
//
//   node scripts/mock-youtube-api.mjs            (port 9999)
//   server: YT_API_BASE=http://localhost:9999/youtube/v3 YT_API_KEY=test-key
//   control: GET /__mock?subs=3090000&views=2200000000&fail=none|500|quota|timeout&release=1
import { createServer } from 'node:http';

const CH = 'UCtQ_9aZaGvAaCeeVXLh2qnQ';
const S = CH.slice(2);
const PORT = Number(process.env.MOCK_PORT ?? 9999);

async function feed(q) {
  const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?${q}`)).text();
  return xml
    .split('<entry>')
    .slice(1)
    .map((e) => ({
      id: /<yt:videoId>([^<]+)/.exec(e)[1],
      title: /<title>([^<]*)/.exec(e)[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
      publishedAt: /<published>([^<]+)/.exec(e)[1],
      views: Number(/views="(\d+)"/.exec(e)?.[1] ?? 0),
    }));
}

const [all, shorts] = await Promise.all([feed(`channel_id=${CH}`), feed(`playlist_id=UUSH${S}`)]);
const longIds = new Set((await feed(`playlist_id=UULF${S}`)).map((v) => v.id));
const shortIds = new Set(shorts.map((v) => v.id));
const merged = new Map([...all, ...shorts].map((v) => [v.id, v]));
let videos = [...merged.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
// hold back the newest upload so "release=1" can simulate a brand-new upload
const heldBack = videos.shift();

const state = { subs: 3_080_000, views: 2_180_000_000, fail: 'none', calls: 0 };

const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
const err = (res, code, reason) => send(res, code, { error: { code, message: reason, errors: [{ reason }] } });

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.searchParams;

  if (url.pathname === '/__mock') {
    if (p.has('subs')) state.subs = Number(p.get('subs'));
    if (p.has('views')) state.views = Number(p.get('views'));
    if (p.has('fail')) state.fail = p.get('fail');
    if (p.get('release') === '1' && heldBack && !videos.includes(heldBack)) videos.unshift(heldBack);
    return send(res, 200, { ...state, videos: videos.length, newest: videos[0]?.title });
  }

  state.calls++;
  if (state.fail === '500') return err(res, 500, 'backendError');
  if (state.fail === 'quota') return err(res, 403, 'quotaExceeded');
  if (state.fail === 'timeout') return; // never respond
  if (p.get('key') !== 'test-key') return err(res, 400, 'keyInvalid');

  const ep = url.pathname.replace('/youtube/v3/', '');
  if (ep === 'channels') {
    return send(res, 200, {
      items: [
        {
          id: CH,
          snippet: {
            title: 'Milo',
            customUrl: '@milosworldus',
            publishedAt: '2025-01-09T00:00:00Z',
            thumbnails: { high: { url: 'https://yt3.ggpht.com/6OHqJKo1n3gOyIkdmZ-vtCwt1pIdk4rPmAzpmJpCy9g6I3aUIX7_xkl-pgZB9vvx3Sc-95_9Kw=s800-c-k-c0x00ffffff-no-rj' } },
          },
          statistics: { subscriberCount: String(state.subs), hiddenSubscriberCount: false, viewCount: String(state.views), videoCount: String(videos.length) },
          contentDetails: { relatedPlaylists: { uploads: `UU${S}` } },
        },
      ],
    });
  }
  if (ep === 'playlistItems') {
    const pl = p.get('playlistId');
    let list = videos;
    if (pl === `UUSH${S}`) list = videos.filter((v) => shortIds.has(v.id));
    else if (pl === `UULF${S}`) list = videos.filter((v) => longIds.has(v.id));
    else if (pl !== `UU${S}`) return err(res, 404, 'playlistNotFound');
    const max = Number(p.get('maxResults') ?? 5);
    const off = Number(p.get('pageToken') ?? 0);
    const page = list.slice(off, off + max);
    return send(res, 200, {
      items: page.map((v) => ({ contentDetails: { videoId: v.id } })),
      ...(off + max < list.length ? { nextPageToken: String(off + max) } : {}),
    });
  }
  if (ep === 'videos') {
    const ids = (p.get('id') ?? '').split(',');
    return send(res, 200, {
      items: videos
        .filter((v) => ids.includes(v.id))
        .map((v, i) => ({
          id: v.id,
          snippet: { title: v.title, publishedAt: v.publishedAt, thumbnails: { high: { url: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` } } },
          contentDetails: { duration: shortIds.has(v.id) ? 'PT52S' : 'PT18M43S' },
          // one in five videos has likes hidden, to exercise that path
          statistics: i % 5 === 4 ? { viewCount: String(v.views) } : { viewCount: String(v.views), likeCount: String(Math.round(v.views / 40)) },
          status: { privacyStatus: 'public' },
        })),
    });
  }
  return err(res, 404, 'notFound');
}).listen(PORT, () => console.log(`mock YouTube API on :${PORT} · ${videos.length} videos (held back: "${heldBack?.title}")`));
