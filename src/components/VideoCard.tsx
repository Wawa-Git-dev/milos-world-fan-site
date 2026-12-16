import { useEffect, useRef, useState } from 'react';
import type { Video } from '../data/channel';
import { useUI } from '../context/UIContext';
import { ago, useNow } from '../context/LiveDataContext';
import { compact, cn, duration, longDate } from '../lib/format';
import { prefersReducedMotion } from '../hooks/useInView';
import { PlayIcon } from './Icons';
import { Thumb } from './Thumb';

const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Views · likes · age, showing only what YouTube actually reported. */
function meta(video: Video, now: number) {
  return [
    video.views !== null ? `${compact(video.views)} views` : null,
    video.likes !== null ? `${compact(video.likes)} likes` : null,
    ago(video.publishedAt, now),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Muted, chrome-less embed shown after hovering a card for a moment. */
function HoverPreview({ id, start }: { id: string; start: number }) {
  const src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&disablekb=1&modestbranding=1&playsinline=1&rel=0&iv_load_policy=3&start=${start}`;
  return (
    <iframe
      title="Preview"
      src={src}
      tabIndex={-1}
      aria-hidden
      allow="autoplay; encrypted-media"
      className="pointer-events-none absolute left-1/2 top-1/2 h-[135%] w-[135%] -translate-x-1/2 -translate-y-1/2 animate-[pop-in_.5s_ease_forwards]"
    />
  );
}

export function VideoCard({ video, rank, size = 'md' }: { video: Video; rank?: number; size?: 'md' | 'lg' }) {
  const { play } = useUI();
  const now = useNow(60_000);
  const [preview, setPreview] = useState(false);
  const timer = useRef<number>(0);
  const isNew = now - Date.parse(video.publishedAt) < 2 * 86_400_000;
  const label = [`Play “${video.title}”`, video.durationSec !== null ? duration(video.durationSec) : null, meta(video, now)].filter(Boolean).join(', ');

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const enter = () => {
    if (!canHover() || prefersReducedMotion()) return;
    timer.current = window.setTimeout(() => setPreview(true), 700);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    setPreview(false);
  };

  return (
    <article className="group" onPointerEnter={enter} onPointerLeave={leave}>
      <button type="button" onClick={() => play(video)} className="block w-full text-left" aria-label={label}>
        <span className="relative block aspect-video overflow-hidden rounded-card ring-1 ring-white/10 transition-all duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-25px_rgb(127_227_236/.45)] group-hover:ring-star/50">
          <Thumb video={video} sizes={size === 'lg' ? '(min-width: 1024px) 640px, 100vw' : '(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw'} className="size-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]" />
          {preview && <HoverPreview id={video.id} start={Math.min(60, Math.floor((video.durationSec ?? 60) * 0.2))} />}
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-night-950/80 via-transparent to-transparent opacity-80 transition-opacity duration-500 group-hover:opacity-40" />

          <span
            aria-hidden
            className={cn(
              'absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-night-950 shadow-2xl transition-all duration-500',
              size === 'lg' ? 'size-20' : 'size-14',
              preview ? 'scale-75 opacity-0' : 'scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:opacity-100',
            )}
          >
            <PlayIcon size={size === 'lg' ? 28 : 20} className="translate-x-0.5" />
          </span>

          {video.durationSec !== null && (
            <span className="absolute bottom-3 right-3 rounded-lg bg-night-950/85 px-2 py-1 text-xs font-bold tabular-nums backdrop-blur">
              {duration(video.durationSec)}
            </span>
          )}
          {rank !== undefined && (
            <span className="absolute left-3 top-3 grid size-9 place-items-center rounded-full bg-moon font-display text-base font-extrabold text-night-950 sketch">
              {rank}
            </span>
          )}
          {isNew && rank === undefined && (
            <span className="absolute left-3 top-3 rounded-full bg-yt px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white">New</span>
          )}
          {preview && (
            <span className="absolute bottom-3 left-3 rounded-lg bg-night-950/85 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-star backdrop-blur">
              Preview · muted
            </span>
          )}
        </span>
        <span className="mt-4 block px-1">
          <span className={cn('line-clamp-2 font-display font-bold leading-snug tracking-tight transition-colors group-hover:text-star', size === 'lg' ? 'text-2xl' : 'text-[17px]')}>
            {video.title}
          </span>
          <span className="mt-1.5 block text-sm text-moon/60" title={`Uploaded ${longDate(video.publishedAt)}`}>{meta(video, now)}</span>
        </span>
      </button>
    </article>
  );
}

export function ShortCard({ video, rank }: { video: Video; rank?: number }) {
  const { play } = useUI();
  const now = useNow(60_000);
  return (
    <article className="group">
      <button type="button" onClick={() => play(video)} className="block w-full text-left" aria-label={[`Play Short “${video.title}”`, meta(video, now)].filter(Boolean).join(', ')}>
        <span className="relative block aspect-[9/16] overflow-hidden rounded-card ring-1 ring-white/10 transition-all duration-500 group-hover:-translate-y-1.5 group-hover:rotate-[-1.2deg] group-hover:shadow-[0_30px_60px_-25px_rgb(139_111_214/.6)] group-hover:ring-lilac/60">
          <Thumb video={video} className="size-full transition-transform duration-[900ms] group-hover:scale-[1.07]" />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/10 to-transparent" />
          {rank !== undefined ? (
            <span className="absolute left-3 top-3 grid size-8 place-items-center rounded-full bg-moon font-display text-sm font-extrabold text-night-950 sketch">{rank}</span>
          ) : (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-night-950/75 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest backdrop-blur">
              <span className="size-1.5 rounded-full bg-yt" /> Short
            </span>
          )}
          <span aria-hidden className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-white/95 text-night-950 opacity-0 transition-all duration-500 group-hover:opacity-100">
            <PlayIcon size={15} className="translate-x-px" />
          </span>
          <span className="absolute inset-x-0 bottom-0 p-4">
            <span className="line-clamp-3 font-display text-[15px] font-bold uppercase leading-tight tracking-tight">{video.title}</span>
            <span className="mt-1.5 block text-xs font-semibold text-moon/70" title={`Uploaded ${longDate(video.publishedAt)}`}>{[video.views !== null ? `${compact(video.views)} views` : null, ago(video.publishedAt, now)].filter(Boolean).join(' · ')}</span>
          </span>
        </span>
      </button>
    </article>
  );
}
