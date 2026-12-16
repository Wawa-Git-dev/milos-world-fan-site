import { useEffect, useRef } from 'react';
import { CHANNEL } from '../data/channel';
import { useUI } from '../context/UIContext';
import { useLiveData } from '../context/LiveDataContext';
import { compact, duration, longDate } from '../lib/format';
import { AnimatedNumber, Avatar, LiveBadge, Spinner, useDatasetStatus } from './Live';
import { Thumb } from './Thumb';
import { prefersReducedMotion } from '../hooks/useInView';
import { PlayIcon, StarIcon, YouTubeIcon } from './Icons';

const FLOATING = [
  { l: '8%', t: '18%', s: 18, d: 0, r: '-12deg' },
  { l: '22%', t: '9%', s: 12, d: 1.4, r: '8deg' },
  { l: '74%', t: '14%', s: 22, d: 0.6, r: '14deg' },
  { l: '88%', t: '30%', s: 14, d: 2.1, r: '-6deg' },
  { l: '56%', t: '6%', s: 10, d: 3, r: '0deg' },
];

export function Hero() {
  const { play } = useUI();
  const { snapshot } = useLiveData();
  const latest = snapshot?.latest ?? null;
  const subs = snapshot?.channel?.subscribers ?? null;
  const subStatus = useDatasetStatus((s) => s.channel);
  const bg = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  // gentle parallax on the banner art
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, window.innerHeight * 1.2);
        if (bg.current) bg.current.style.transform = `translate3d(0, ${y * 0.3}px, 0) scale(${1.06 + y * 0.00008})`;
        if (content.current) content.current.style.opacity = String(Math.max(0, 1 - y / (window.innerHeight * 0.75)));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const ticker = snapshot?.tickerTitles ?? [];

  return (
    <section id="home" aria-label="Welcome" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      {/* Milo's original channel banner (2560×1440), used as-is */}
      <div ref={bg} className="absolute inset-0 -z-20 will-change-transform" style={{ transform: 'scale(1.06)' }}>
        <img
          src="/assets/milo-banner-1280.jpg"
          srcSet="/assets/milo-banner-1280.jpg 1280w, /assets/milo-banner-full.jpg 2560w"
          sizes="100vw"
          alt="Milo's channel banner: a moonlit meadow with Milo beside a sign that reads ‘I’m NOT a mountain’"
          className="size-full object-cover object-[47%_42%]"
          fetchPriority="high"
          width={2560}
          height={1440}
        />
      </div>

      {/* legibility gradients */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-night-950/70 via-night-950/5 to-night-950" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-gradient-to-t from-night-950 via-night-950/85 to-transparent" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_44%_38%,transparent_0%,transparent_35%,rgb(4_6_26/.55)_80%)]" />
      <div aria-hidden className="grain absolute inset-0 -z-10" />

      {/* moon glow echoing the banner's moon */}
      <div aria-hidden className="pointer-events-none absolute left-[43%] top-[36%] -z-10 size-[34vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-moon/20 blur-[70px] animate-glow" />

      {FLOATING.map((f, i) => (
        <StarIcon
          key={i}
          size={f.s}
          className="pointer-events-none absolute -z-10 text-star/80 drop-shadow-[0_0_10px_var(--color-star)] animate-float"
          style={{ left: f.l, top: f.t, animationDelay: `${f.d}s`, ['--r' as string]: f.r }}
        />
      ))}

      <div ref={content} className="container-x relative mt-auto pb-10 pt-36 sm:pb-14 lg:pb-16">
        <div className="grid items-end gap-10 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-7 flex items-center gap-4 opacity-0 animate-[rise_.9s_.15s_cubic-bezier(.2,.7,.2,1)_forwards]">
              <span className="relative block size-16 shrink-0 overflow-hidden rounded-full bg-white sketch sm:size-[72px]">
                <Avatar size={256} alt="Milo's profile picture" />
              </span>
              <div>
                <p className="font-display text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">MILO</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm font-semibold text-moon/70">
                  <span>{CHANNEL.handle}</span>
                  {subs !== null && (
                    <>
                      <span aria-hidden className="size-1 rounded-full bg-moon/40" />
                      <span className="inline-flex items-center gap-2">
                        <span>
                          <AnimatedNumber value={subs} format={(n) => compact(n, 2)} className="font-extrabold text-moon" /> subscribers
                        </span>
                        {subStatus.tone === 'live' && <LiveBadge />}
                      </span>
                    </>
                  )}
                </p>
                {subs !== null && (
                  <p className="mt-1 text-[11px] font-semibold text-moon/60" title="YouTube publishes subscriber counts rounded to 3 significant figures, and they can lag by a while.">
                    {subStatus.tone === 'live' ? subStatus.label.replace(/^Live data · updated/, 'Updated') : subStatus.label} · rounded by YouTube
                  </p>
                )}
              </div>
            </div>

            <h1 className="font-display font-extrabold uppercase leading-[0.86] tracking-[-0.045em]">
              <span className="block text-[clamp(1.6rem,4.2vw,3.4rem)] text-moon/90 opacity-0 animate-[rise_.9s_.3s_cubic-bezier(.2,.7,.2,1)_forwards]">
                Welcome to
              </span>
              <span className="text-gradient block text-[clamp(3.4rem,13vw,5.5rem)] sm:whitespace-nowrap sm:text-[clamp(4.5rem,9.4vw,9.4rem)] opacity-0 animate-[rise_1s_.42s_cubic-bezier(.2,.7,.2,1)_forwards]">
                Milo’s World.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-[clamp(1rem,1.5vw,1.2rem)] font-medium leading-relaxed text-moon/75 opacity-0 animate-[rise_.9s_.6s_cubic-bezier(.2,.7,.2,1)_forwards]">
              Entertainment, unforgettable moments and a whole lot of chaos. Welcome to the world of Milo.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3 opacity-0 animate-[rise_.9s_.75s_cubic-bezier(.2,.7,.2,1)_forwards]">
              <a href={CHANNEL.subscribeUrl} target="_blank" rel="noopener noreferrer" className="btn-yt !px-7 !py-4 text-base">
                <YouTubeIcon size={22} /> Subscribe
              </a>
              <button
                type="button"
                disabled={!latest}
                onClick={() => latest && play(latest)}
                className="btn-moon !px-7 !py-4 text-base"
              >
                <span className="grid size-6 place-items-center rounded-full bg-night-950 text-moon">
                  {latest ? <PlayIcon size={12} className="translate-x-px" /> : <Spinner className="size-3" />}
                </span>
                Watch latest video
              </button>
              {latest && (
                <p className="w-full pt-1 text-sm text-moon/65 sm:w-auto sm:pl-2 sm:pt-0 xl:hidden">
                  Latest: <span className="font-semibold text-moon/80">{latest.title}</span>
                </p>
              )}
            </div>
          </div>

          {/* newest upload, detected automatically */}
          {latest ? (
          <button
            key={latest.id}
            type="button"
            onClick={() => play(latest)}
            className="group glass hidden w-[320px] rounded-card bg-night-900/50 p-3 text-left opacity-0 transition-transform duration-500 animate-[rise_.9s_.9s_cubic-bezier(.2,.7,.2,1)_forwards] hover:-translate-y-1 xl:block"
            aria-label={`Play the latest upload: ${latest.title}`}
          >
            <span className="relative block aspect-video overflow-hidden rounded-2xl">
              <Thumb video={latest} eager sizes="320px" className="size-full transition-transform duration-700 group-hover:scale-105" />
              <span aria-hidden className="absolute inset-0 grid place-items-center bg-night-950/20">
                <span className="grid size-12 place-items-center rounded-full bg-white/95 text-night-950 transition-transform duration-500 group-hover:scale-110">
                  <PlayIcon size={18} className="translate-x-px" />
                </span>
              </span>
              <span className="absolute left-2.5 top-2.5 rounded-full bg-yt px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white">
                Latest {latest.kind === 'short' ? 'Short' : 'video'}
              </span>
            </span>
            <span className="block px-2 pb-1 pt-3">
              <span className="block truncate font-display font-bold">{latest.title}</span>
              <span className="mt-0.5 block text-xs text-moon/65">
                {longDate(latest.publishedAt)}
                {latest.durationSec !== null && ` · ${duration(latest.durationSec)}`}
                {latest.views !== null && ` · ${compact(latest.views)} views`}
              </span>
            </span>
          </button>
          ) : (
            <div aria-hidden className="glass hidden h-[262px] w-[320px] animate-pulse rounded-card bg-night-900/50 xl:block" />
          )}
        </div>
      </div>

      {/* title ticker */}
      <div className="relative min-h-[49px] border-y border-white/[.07] bg-night-950/70 py-3.5 backdrop-blur-md" aria-hidden>
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap hover:[animation-play-state:paused]">
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i} className="flex items-center gap-10 font-display text-sm font-bold uppercase tracking-wide text-moon/60">
              {t}
              <StarIcon size={12} className="text-star" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
