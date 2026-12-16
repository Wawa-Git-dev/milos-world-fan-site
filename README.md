# Milo's World: unofficial creator site concept

A concept website for the YouTube creator **Milo ([@Milosworldus](https://www.youtube.com/@Milosworldus))**.
It is **unofficial and fan-made**. Milo doesn't operate or endorse it, and the site says so in the nav, the mobile menu and the footer.

Every number, video and thumbnail on the page comes from YouTube and updates automatically. Nothing is hardcoded or simulated.

Stack: **React 19 + TypeScript + Tailwind CSS v4 + Vite**, plus a small **Node 24** data server (`server/`). The server uses only Node's built-in modules, no framework.

## Run it

```bash
npm install
npm run dev      # site on http://localhost:5173, data server on :8787 (proxied as /api)
npm run build    # type-check frontend + server, build the site into dist/
npm start        # production: one Node process serves dist/ and /api on $PORT (default 8787)
```

Requires **Node 24 or newer**, which runs the TypeScript server directly. Settings are read from a `.env` file if one exists (copy `.env.example`).

## Two modes

| | **Keyless** (default, no setup) | **YouTube Data API** (set `YT_API_KEY`) |
| --- | --- | --- |
| Source | YouTube's public RSS feeds | YouTube Data API v3 |
| Newest upload, titles, dates, thumbnails, links | ✅ automatic | ✅ automatic |
| Per-video views | ✅ (from the feed) | ✅ |
| Subscribers, total channel views, video count | ❌ shown as "needs API key" | ✅ |
| Likes, durations | ❌ hidden | ✅ (likes hidden where the creator hides them) |
| Video library | the ~23 most recent uploads | the full back catalogue (up to `MAX_LIBRARY`) |
| Shorts vs videos | YouTube's own Shorts playlist | YouTube's own Shorts playlist |

The site never fills a missing value with a guess. Anything YouTube didn't provide shows as "—" with the reason.

## Setting up the API key

1. Go to [Google Cloud Console](https://console.cloud.google.com/), create a project and enable **YouTube Data API v3**.
2. Under **Credentials**, create an **API key**. Restrict it to the *YouTube Data API v3*. If your host has a fixed outbound IP, restrict it to that IP as well.
3. Set it as an environment variable on the server:

   ```
   YT_API_KEY=your-key-here
   ```

   Use a `.env` file next to `package.json` locally (it's git-ignored), or your host's environment settings.

The key is read only by the Node server (`server/config.ts`). It is never sent to the browser, never included in the frontend bundle, and redacted from all logs and error messages. Browsers only talk to `/api/*` on your own server.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| **`YOUTUBE_API_KEY`** (or `YT_API_KEY`) | *(none)* | YouTube Data API v3 key. Enables subscribers, channel views, video count, likes, durations and the full library. |
| `PORT` | `8787` | Port for `npm start` |
| `HOST` | `0.0.0.0` | Interface to bind |
| `YT_CHANNEL_ID` | `UCtQ_9aZaGvAaCeeVXLh2qnQ` | Milo's channel |
| `CACHE_DIR` | `server/.cache` | Where the last good data is saved (survives restarts) |
| `REFRESH_CHANNEL_SEC` | `300` | Subscribers / channel views / video count |
| `REFRESH_UPLOADS_SEC` | `300` | New-upload check |
| `REFRESH_STATS_SEC` | `600` | Per-video views and likes |
| `REFRESH_LIBRARY_SEC` | `3600` | Full catalogue re-scan (API mode) |
| `MAX_LIBRARY` | `600` | Most videos kept in the library |
| `YT_TIMEOUT_MS` | `10000` | Timeout for each YouTube request |
| `DEV_API_PORT` | `8787` | `npm run dev` only: port of the dev data server |
| `YT_API_BASE`, `YT_RSS_BASE` | Google's URLs | For tests only (see the mock below) |

## How it works

```
YouTube Data API / RSS  ──(scheduled, server only)──►  server/  ──►  in-memory + disk cache
                                                           │
browser ◄── /api/snapshot (polled ~every 10–60 s) ◄────────┤   counts, latest upload, status
        ◄── /api/videos?filter&offset&q ◄──────────────────┤   paginated library
        ◄── /api/avatar/:size ◄────────────────────────────┘   profile picture (cached)
```

- **The server is the only thing that calls YouTube**, on its own schedule. Visitors never trigger YouTube requests, so traffic doesn't cost quota.
- **Each dataset refreshes independently** (channel, uploads, stats, library). A failure backs off exponentially (30 s up to 15 min; 30 min after a quota error) and keeps the last good data.
- **Fallbacks, in order:**
  1. If the API fails, the server uses the RSS feeds for uploads and views.
  2. If YouTube is fully unreachable, it serves the last data it saved to disk.
  3. If our own server is unreachable, the browser shows its last copy from `localStorage`.

  Every level is labelled on the page: *Live data · updated 2 mins ago*, *Updating…*, *Last updated 20 mins ago · retrying*, *Connection error · showing data from …*. Fake numbers are never shown.
- **The browser** polls `/api/snapshot` right after the server's next scheduled refresh (it reports `nextRefreshAt`). It stops while the tab is hidden and retries with backoff when offline. Numbers only animate between two real values.
- **Profile picture:** the server fetches the current one from YouTube (with the API key) and caches it on disk. It falls back to the bundled copies in `public/assets/`. The browser falls back too if the image fails.

### Quota

YouTube gives each project **10,000 units a day**. Every call this server makes (`channels.list`, `playlistItems.list`, `videos.list`) costs 1 unit. With the defaults and Milo's ~280 videos, it uses roughly **2,500 units a day**. `GET /api/health` reports the running total. If you lower the refresh intervals, keep that budget in mind.

## Limits on "real-time"

- **Subscriber counts are rounded by YouTube** to three significant figures (for example 3.08M) for every public client, including the API. The exact number isn't public, so the counter changes in steps of 10K and says so.
- **YouTube's own counts lag.** View, like and subscriber numbers can trail the real value by minutes to hours on YouTube's side, and this site adds up to one refresh interval (5–10 min by default). It reports "updated x ago" instead of claiming real-time.
- **New uploads** appear within one uploads interval (5 min by default), plus however long YouTube takes to list the video.
- **Keyless mode** has no subscriber or channel-view figures at all. The RSS feeds don't include them, and the site doesn't guess.
- **Hidden values:** if the creator hides likes on a video, or hides the subscriber count, the site shows that value as hidden.

## Deploying to Cloudflare (Workers or Pages)

**Workers (this project):** `wrangler.jsonc` + `worker/index.ts` serve `dist/` as static assets and run `/api/*` as code. Workers Builds deploys on every push to `main`. The `YOUTUBE_API_KEY` secret is read from `env` and never leaves the Worker.

**Pages:** the same handlers also work as Pages Functions:

The `functions/` folder is a Cloudflare Pages Functions backend that serves the same `/api/*` routes as the Node server. Shared code lives in `edge/`.

| Pages setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Secret (Settings → Variables and Secrets → Production) | **`YOUTUBE_API_KEY`**, read as `context.env.YOUTUBE_API_KEY` |
| Optional KV binding | `YT_CACHE`, a single cache shared by every data center (otherwise each data center uses its own Cloudflare cache) |

Pages Functions don't run in the background, so there's no scheduler. Each dataset (subscribers, new uploads, video stats, library) is cached at Cloudflare. A request always gets the cached copy right away. Once a copy is older than its interval (5 min, 5 min, 10 min, 60 min), one background refresh fetches new data from YouTube. If YouTube fails, the last good copy stays and retries back off. Without the secret, the API falls back to the keyless RSS mode.

Test locally on Cloudflare's runtime: put `YOUTUBE_API_KEY=…` in `.dev.vars` (git-ignored), then run `npm run build && npm run dev:cf`.

## Deploying as a Node server

Run it anywhere that keeps a Node 24 process running: a VPS, Render, Railway, Fly.io, or a container. Then:

```bash
npm ci && npm run build && npm start
```

Set `YT_API_KEY` (and `PORT` if your host assigns one) in the host's environment. Give `CACHE_DIR` a persistent volume so the last good data survives redeploys. Purely static hosts (GitHub Pages and the like) can't run the scheduler. On those, the page loads but shows "Connection error".

## Testing without a key

`scripts/mock-youtube-api.mjs` is a **test fixture**: a local stand-in for the YouTube Data API. It's seeded with the channel's real public RSS data, and you set its subscriber/view totals and likes through a control URL. Use it to check API mode, value changes, new-upload detection and failure handling:

```bash
node scripts/mock-youtube-api.mjs     # :9999; holds back the newest upload
# .env:  YT_API_KEY=test-key  YT_API_BASE=http://localhost:9999/youtube/v3  REFRESH_CHANNEL_SEC=10 …
# then:  /__mock?subs=3090000&views=2181234567   change totals
#        /__mock?release=1                        "publish" the held-back upload
#        /__mock?fail=500 | quota | timeout | none
```

Never point production at the mock.

## Content sources

- **Profile picture and banner** (`public/assets/`): the original files from the channel at YouTube's own sizes, used as offline fallbacks. They are not redrawn or edited.
- **Socials** (`src/data/channel.ts`): only the links in the "Links" section of the channel's About panel: TikTok `@miloanalyzes`, Spotify "MiloRanks", and the merch store `milosworld.us`.
- **Not included on purpose:**
  - Instagram and Facebook. The channel doesn't link either.
  - Discord. No invite is linked; "Join the community" goes to the channel's Posts tab.
  - The business email listed on the channel.

## Structure

```
server/            index.ts (HTTP + static), refresh.ts (scheduler), youtube.ts (API),
                   rss.ts (keyless feeds), store.ts (cache), config.ts, http.ts
shared/types.ts    data shapes shared by server and frontend
src/context/       LiveDataContext (polling, status, offline copy), UIContext (player, toasts)
src/hooks/         useVideoPages (library pages), useCountUp, useInView
src/components/    Live.tsx (AnimatedNumber, LiveBadge, StatusPill, Avatar) + page sections
scripts/           dev.mjs (runs both dev servers), mock-youtube-api.mjs (test fixture)
```

## Notes

- Videos play in a `youtube-nocookie.com` embed. Hovering a long-form card (mouse only) plays a muted preview.
- `index.html` ships with `robots: noindex` so this concept doesn't compete with Milo's real presence in search.
- The site respects `prefers-reduced-motion`. It also has a skip link, visible focus styles, a keyboard-navigable tab list, and a modal with Esc to close and a focus trap.
