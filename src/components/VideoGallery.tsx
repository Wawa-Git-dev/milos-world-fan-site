import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { VideoFilter } from '../../shared/types';
import { CHANNEL } from '../data/channel';
import { useLiveData } from '../context/LiveDataContext';
import { useVideoPages } from '../hooks/useVideoPages';
import { cn } from '../lib/format';
import { ArrowUpRight, CloseIcon, SearchIcon, YouTubeIcon } from './Icons';
import { Spinner, StatusPill, useDatasetStatus } from './Live';
import { SectionHeader } from './Reveal';
import { ShortCard, VideoCard } from './VideoCard';

const FILTERS: { id: VideoFilter; label: string; hint: string }[] = [
  { id: 'latest', label: 'Latest uploads', hint: 'Everything, newest first' },
  { id: 'popular', label: 'Popular', hint: 'Most viewed' },
  { id: 'videos', label: 'Videos', hint: 'Long-form videos only' },
  { id: 'shorts', label: 'Shorts', hint: 'Shorts only' },
];

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function VideoGallery() {
  const [filter, setFilter] = useState<VideoFilter>('latest');
  const [query, setQuery] = useState('');
  const q = useDebounced(query, 250);
  const { snapshot } = useLiveData();
  const st = snapshot?.status;
  // re-fetch shown pages whenever the server refreshes uploads, statistics or the library
  const version = `${st?.uploads.updatedAt}|${st?.stats.updatedAt}|${st?.library.updatedAt}`;
  const lib = useVideoPages(filter, q, version);
  const statsStatus = useDatasetStatus((s) => s.stats);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const el = tabsRef.current?.querySelector<HTMLButtonElement>(`[data-f="${filter}"]`);
      const strip = tabsRef.current;
      if (!el || !strip) return;
      setPill({ left: el.offsetLeft, width: el.offsetWidth });
      // keep the active tab visible inside the horizontal strip (never scrolls the page)
      const target = el.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2;
      strip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [filter, lib.counts]);

  const onTabKey = (e: React.KeyboardEvent) => {
    const i = FILTERS.findIndex((f) => f.id === filter);
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = FILTERS[(i + dir + FILTERS.length) % FILTERS.length].id;
    setFilter(next);
    tabsRef.current?.querySelector<HTMLButtonElement>(`[data-f="${next}"]`)?.focus();
  };

  const ranked = filter === 'popular';
  const vids = lib.items.filter((v) => v.kind === 'video');
  const shorts = lib.items.filter((v) => v.kind === 'short');
  const rankOf = new Map(lib.items.map((v, i) => [v.id, i + 1]));
  const firstLoad = lib.loading && lib.items.length === 0;

  return (
    <section id="videos" aria-labelledby="videos-title" className="relative py-24 sm:py-32">
      <div className="container-x">
        <SectionHeader
          eyebrow="Watch"
          title={
            <span id="videos-title">
              The video <span className="text-gradient">vault.</span>
            </span>
          }
          lede="Every upload, pulled straight from the channel and kept up to date automatically. Hover a video for a muted preview, tap to play it right here."
          action={
            <div className="flex flex-col items-start gap-3 md:items-end">
              <StatusPill tone={statsStatus.tone} label={statsStatus.label.replace('Live data', 'Live stats')} />
              <a href={CHANNEL.videosUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                All videos on YouTube <ArrowUpRight size={18} />
              </a>
            </div>
          }
        />

        {/* controls */}
        <div className="sticky top-[76px] z-20 -mx-5 mb-10 px-5 sm:mx-0 sm:px-0">
          <div className="glass flex flex-col gap-3 rounded-card bg-night-900/75 p-2 md:flex-row md:items-center md:justify-between">
            <div ref={tabsRef} role="tablist" aria-label="Video categories" onKeyDown={onTabKey} className="no-scrollbar relative flex overflow-x-auto">
              <span
                aria-hidden
                className="absolute top-0 h-full rounded-full bg-moon transition-all duration-500 ease-[cubic-bezier(.3,.9,.3,1)]"
                style={{ left: pill.left, width: pill.width }}
              />
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  data-f={f.id}
                  role="tab"
                  type="button"
                  title={f.hint}
                  aria-selected={filter === f.id}
                  aria-controls="video-results"
                  tabIndex={filter === f.id ? 0 : -1}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    'relative flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-extrabold transition-colors duration-300',
                    filter === f.id ? 'text-night-950' : 'text-moon/65 hover:text-moon',
                  )}
                >
                  {f.label}
                  {lib.counts && (
                    <span className={cn('rounded-full px-1.5 py-px text-[11px] tabular-nums', filter === f.id ? 'bg-night-950/10' : 'bg-white/10')}>
                      {lib.counts[f.id]}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <label className="relative flex items-center md:w-72">
              <span className="sr-only">Search videos</span>
              <SearchIcon size={18} className="pointer-events-none absolute left-4 text-moon/60" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles…"
                className="w-full rounded-full border border-white/10 bg-night-950/60 py-2.5 pl-11 pr-10 text-sm font-semibold text-moon placeholder:text-moon/50 focus:border-star/60 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {lib.loading && !firstLoad ? (
                <Spinner className="absolute right-3" />
              ) : (
                query && (
                  <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-2 grid size-7 place-items-center rounded-full text-moon/60 hover:bg-white/10 hover:text-moon">
                    <CloseIcon size={14} />
                  </button>
                )
              )}
            </label>
          </div>
        </div>

        <div id="video-results" role="tabpanel" aria-live="polite" aria-busy={lib.loading}>
          {lib.error && lib.items.length > 0 && (
            <p className="mb-6 rounded-2xl border border-amber-300/25 bg-amber-300/[.06] px-4 py-3 text-sm text-amber-100/90">
              Couldn’t refresh the library ({lib.error}). Showing the last videos we loaded; retrying automatically.
            </p>
          )}

          {firstLoad && <Skeleton filter={filter} />}

          {!lib.loading && lib.items.length === 0 && (
            <div className="glass rounded-panel px-6 py-16 text-center">
              {lib.error ? (
                <>
                  <p className="font-display text-2xl font-bold">The video library is unavailable right now.</p>
                  <p className="mt-2 text-moon/70">{lib.error}. It will retry automatically. Meanwhile, everything is on YouTube.</p>
                </>
              ) : q ? (
                <>
                  <p className="font-display text-2xl font-bold">Nothing matches “{q}”.</p>
                  <p className="mt-2 text-moon/70">{lib.complete ? 'Try another word.' : 'Only recent uploads are searchable here. The full library lives on YouTube.'}</p>
                </>
              ) : (
                <p className="font-display text-2xl font-bold">No uploads found yet.</p>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {q && <button className="btn-ghost" onClick={() => setQuery('')}>Clear search</button>}
                <a
                  className="btn-yt"
                  href={q ? `https://www.youtube.com/@Milosworldus/search?query=${encodeURIComponent(q)}` : CHANNEL.videosUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <YouTubeIcon size={18} /> {q ? 'Search on YouTube' : 'Open YouTube'}
                </a>
              </div>
            </div>
          )}

          {vids.length > 0 && (
            <div>
              {shorts.length > 0 && <GroupLabel label="Videos" count={vids.length} />}
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {vids.map((v, i) => (
                  <div key={v.id} className="opacity-0 animate-[pop-in_.6s_cubic-bezier(.2,.7,.2,1)_forwards]" style={{ animationDelay: `${(i % 12) * 50}ms` }}>
                    <VideoCard video={v} rank={ranked ? rankOf.get(v.id) : undefined} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {shorts.length > 0 && (
            <div className={cn(vids.length > 0 && 'mt-20')}>
              {vids.length > 0 && <GroupLabel label="Shorts" count={shorts.length} link={{ href: CHANNEL.shortsUrl, text: 'All Shorts' }} />}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-6">
                {shorts.map((v, i) => (
                  <div key={v.id} className="opacity-0 animate-[pop-in_.6s_cubic-bezier(.2,.7,.2,1)_forwards]" style={{ animationDelay: `${(i % 12) * 40}ms` }}>
                    <ShortCard video={v} rank={ranked ? rankOf.get(v.id) : undefined} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {lib.items.length > 0 && (
            <div className="mt-14 flex flex-col items-center gap-3">
              {lib.hasMore ? (
                <button type="button" onClick={lib.loadMore} disabled={lib.loadingMore} className="btn-ghost min-w-48">
                  {lib.loadingMore ? (
                    <>
                      <Spinner /> Loading…
                    </>
                  ) : (
                    'Load more'
                  )}
                </button>
              ) : (
                <a href={filter === 'shorts' ? CHANNEL.shortsUrl : CHANNEL.videosUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                  {lib.complete ? 'That’s everything. Watch on YouTube' : 'More on YouTube'} <ArrowUpRight size={16} />
                </a>
              )}
              <p className="text-xs text-moon/55">
                Showing {lib.items.length} of {lib.total}
                {!lib.complete && ' recent uploads'}
                {!lib.complete && !st?.apiKeyConfigured && ' · the full back catalogue appears once the YouTube API key is set'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Skeleton({ filter }: { filter: VideoFilter }) {
  if (filter === 'shorts')
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="aspect-[9/16] animate-pulse rounded-card bg-white/[.06]" />
        ))}
      </div>
    );
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i}>
          <div className="aspect-video animate-pulse rounded-card bg-white/[.06]" />
          <div className="mt-4 h-4 w-4/5 animate-pulse rounded-full bg-white/[.06]" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-white/[.04]" />
        </div>
      ))}
    </div>
  );
}

function GroupLabel({ label, count, link }: { label: string; count: number; link?: { href: string; text: string } }) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <h3 className="font-display text-xl font-extrabold uppercase tracking-tight">{label}</h3>
      <span className="text-sm font-bold text-moon/55">{count}</span>
      <span className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
      {link && (
        <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-star hover:underline">
          {link.text} <ArrowUpRight size={15} />
        </a>
      )}
    </div>
  );
}
