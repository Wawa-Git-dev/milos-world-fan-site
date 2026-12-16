import type { Video } from '../data/channel';
import { ago, useLiveData, useNow } from '../context/LiveDataContext';
import { useUI } from '../context/UIContext';
import { compact, cn, duration, longDate } from '../lib/format';
import { ArrowUpRight, PlayIcon } from './Icons';
import { LiveBadge } from './Live';
import { Reveal } from './Reveal';
import { Thumb } from './Thumb';

const meta = (v: Video) =>
  [v.durationSec !== null ? duration(v.durationSec) : null, v.views !== null ? `${compact(v.views)} views` : null, v.likes !== null ? `${compact(v.likes)} likes` : null]
    .filter(Boolean)
    .join(' · ');

/** Always the channel's newest upload, detected by the backend. */
export function Featured() {
  const { play } = useUI();
  const { snapshot } = useLiveData();
  const now = useNow();
  const main = snapshot?.latest ?? null;
  // the newest upload of the *other* format, so both a video and a Short are always one click away
  const other = main ? (main.kind === 'short' ? snapshot?.latestVideo : snapshot?.latestShort) ?? null : null;
  const isShort = main?.kind === 'short';

  return (
    <section id="featured" aria-labelledby="featured-title" className="relative py-10 sm:py-16">
      <div className="container-x">
        <Reveal>
          <div className="relative overflow-hidden rounded-shell border border-white/10 bg-night-900">
            {main && (
              <div aria-hidden className="absolute inset-0 opacity-50 blur-3xl saturate-150">
                <Thumb video={main} sizes="320px" className="size-full scale-125" />
              </div>
            )}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-night-950 via-night-950/85 to-night-950/40" />
            <div aria-hidden className="grain absolute inset-0" />

            {!main ? (
              <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.35fr_1fr] lg:p-14">
                <div className="aspect-video animate-pulse rounded-card bg-white/[.06] lg:order-2" />
                <div className="space-y-4 lg:order-1">
                  <div className="h-7 w-40 animate-pulse rounded-full bg-white/[.06]" />
                  <div className="h-24 animate-pulse rounded-2xl bg-white/[.06]" />
                  <div className="h-5 w-2/3 animate-pulse rounded-full bg-white/[.06]" />
                </div>
              </div>
            ) : (
              <div
                key={main.id}
                className={cn(
                  'relative grid gap-10 p-6 sm:p-10 lg:items-center lg:gap-14 lg:p-14',
                  isShort ? 'lg:grid-cols-[1fr_auto]' : 'lg:grid-cols-[1.35fr_1fr]',
                )}
              >
                {/* main thumbnail */}
                <button
                  type="button"
                  onClick={() => play(main)}
                  className={cn(
                    'group relative block overflow-hidden rounded-card ring-1 ring-white/15 shadow-[0_40px_100px_-40px_rgb(0_0_0/.9)] lg:order-2',
                    isShort ? 'mx-auto aspect-[9/16] w-full max-w-[320px]' : 'aspect-video',
                  )}
                  aria-label={`Play the newest upload: ${main.title}`}
                >
                  <Thumb video={main} eager sizes="(min-width: 1024px) 640px, 100vw" className="size-full transition-transform duration-[1200ms] ease-out group-hover:scale-105" />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-night-950/70 via-transparent" />
                  <span aria-hidden className="absolute left-1/2 top-1/2 grid size-24 -translate-x-1/2 -translate-y-1/2 place-items-center">
                    <span className="absolute inset-0 animate-ping rounded-full bg-white/25 [animation-duration:2.4s]" />
                    <span className="relative grid size-20 place-items-center rounded-full bg-white text-night-950 shadow-2xl transition-transform duration-500 group-hover:scale-110">
                      <PlayIcon size={30} className="translate-x-0.5" />
                    </span>
                  </span>
                  <span className="absolute bottom-4 left-4 rounded-full bg-night-950/80 px-3 py-1.5 text-xs font-extrabold uppercase tracking-widest backdrop-blur">
                    {isShort ? 'Short' : 'Video'}
                    {main.durationSec !== null && ` · ${duration(main.durationSec)}`}
                  </span>
                </button>

                <div className="lg:order-1">
                  <span className="eyebrow">
                    <LiveBadge className="!px-1.5" /> Newest upload · {ago(main.publishedAt, now)}
                  </span>
                  <h2 id="featured-title" className="mt-5 font-display text-[clamp(2.1rem,4.6vw,4.2rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.035em]">
                    {main.title}
                  </h2>
                  <p className="mt-5 text-[15px] font-semibold text-moon/60">
                    Published {longDate(main.publishedAt)}
                    {meta(main) && <span className="text-moon/60"> · {meta(main)}</span>}
                  </p>

                  <div className="mt-8 flex flex-wrap gap-3">
                    <button type="button" onClick={() => play(main)} className="btn-moon">
                      <PlayIcon size={16} /> Watch now
                    </button>
                    <a href={main.url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                      Open on YouTube <ArrowUpRight size={16} />
                    </a>
                  </div>

                  {other && (
                    <button
                      type="button"
                      onClick={() => play(other)}
                      className="group mt-8 flex w-full items-center gap-4 rounded-2xl border border-white/10 bg-white/[.04] p-3 text-left transition-colors hover:border-star/40 hover:bg-star/[.06]"
                      aria-label={`Play the latest ${other.kind === 'short' ? 'Short' : 'video'}: ${other.title}`}
                    >
                      <span className={cn('relative block shrink-0 overflow-hidden rounded-xl', other.kind === 'short' ? 'aspect-[9/16] w-16' : 'aspect-video w-36')}>
                        <Thumb video={other} sizes="160px" className="size-full transition-transform duration-700 group-hover:scale-110" />
                        <span aria-hidden className="absolute inset-0 grid place-items-center bg-night-950/30 opacity-0 transition-opacity group-hover:opacity-100">
                          <PlayIcon size={22} />
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-star">
                          Latest {other.kind === 'short' ? 'Short' : 'video'}
                        </span>
                        <span className="mt-1 line-clamp-2 block font-display font-bold leading-snug">{other.title}</span>
                        <span className="mt-1 block text-xs text-moon/65">
                          {[meta(other), ago(other.publishedAt, now)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
