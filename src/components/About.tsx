import { useRef } from 'react';
import { CHANNEL } from '../data/channel';
import { ArrowUpRight, SparkIcon, StarIcon, YouTubeIcon } from './Icons';
import { Reveal } from './Reveal';
import { Avatar } from './Live';
import { useLiveData } from '../context/LiveDataContext';

/** Content pillars, each backed by real upload titles from the channel. */
const PILLARS = [
  { title: 'Rankings', body: 'From the craziest climbing moments to the weirdest sea creatures, ranked.', example: 'RANKING THE CRAZIEST CLIMBING MOMENTS' },
  { title: 'Backstories', body: 'The stories behind the internet’s strangest clips and characters.', example: 'The 2011 Jupiter Incident...' },
  { title: 'Funniest moments', body: 'Compilations that are pure, concentrated chaos.', example: 'Funniest GILLA Moments EVER' },
  { title: 'Real or not?', body: 'Putting the internet’s wildest videos to the test.', example: 'REAL VS AI VIDEOS...' },
];

export function About() {
  const card = useRef<HTMLDivElement>(null);
  const joinedAt = useLiveData().snapshot?.channel?.joinedAt;
  const joined = joinedAt ? new Date(joinedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : null;

  // pointer tilt on the portrait
  const onMove = (e: React.PointerEvent) => {
    const el = card.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
  };
  const reset = () => card.current && (card.current.style.transform = '');

  return (
    <section id="about" aria-labelledby="about-title" className="relative overflow-hidden py-24 sm:py-32">
      <div className="container-x grid items-center gap-16 lg:grid-cols-[1fr_1.1fr] lg:gap-24">
        {/* portrait */}
        <Reveal className="relative mx-auto w-full max-w-[520px]">
          <div onPointerMove={onMove} onPointerLeave={reset} className="relative aspect-square">
            <div aria-hidden className="absolute inset-[-6%] rounded-full border-2 border-dashed border-star/30 animate-spin-slow" />
            <div aria-hidden className="absolute inset-[-14%] rounded-full border border-white/[.06]" />
            <div aria-hidden className="absolute inset-[8%] rounded-full bg-star/25 blur-[80px] animate-glow" />
            <div ref={card} className="relative size-full transition-transform duration-300 ease-out [transform-style:preserve-3d]">
              <div className="size-full overflow-hidden rounded-full bg-white sketch !shadow-[0_0_0_6px_#000,14px_16px_0_0_#000]">
                <Avatar size={900} alt="Milo's profile picture: a smiling grey character with two pointed peaks, drawn with thick black lines" />
              </div>
              <div className="absolute -right-2 top-[8%] rotate-6 rounded-2xl border-2 border-black bg-moon px-4 py-2.5 text-night-950 shadow-[4px_5px_0_#000] [transform:translateZ(40px)_rotate(6deg)]">
                <p className="font-hand text-xl leading-none">{CHANNEL.handle}</p>
              </div>
              {joined && (
                <div className="absolute -left-4 bottom-[12%] -rotate-3 rounded-2xl border-2 border-black bg-night-800 px-4 py-3 shadow-[4px_5px_0_#000] [transform:translateZ(60px)_rotate(-3deg)]">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-star">On YouTube since</p>
                  <p className="font-display text-lg font-extrabold">{joined}</p>
                </div>
              )}
            </div>
          </div>
          <StarIcon aria-hidden size={26} className="absolute -left-6 top-4 text-star animate-float [--r:12deg]" />
          <SparkIcon aria-hidden size={22} className="absolute -bottom-2 right-6 text-lilac animate-float [animation-delay:1.2s]" />
        </Reveal>

        {/* copy */}
        <div>
          <Reveal>
            <span className="eyebrow">About</span>
          </Reveal>
          <Reveal delay={80}>
            <h2 id="about-title" className="h-section mt-5">
              Get to know <span className="text-gradient">Milo</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-moon/75 sm:text-xl">
              Welcome to Milo’s World, where entertainment never gets boring. From hilarious moments and crazy rankings to
              fascinating stories, there’s always something new to discover.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {PILLARS.map((p, i) => (
              <Reveal key={p.title} delay={200 + i * 70}>
                <div className="group h-full rounded-2xl border border-white/[.08] bg-white/[.03] p-5 transition-all duration-500 hover:-translate-y-1 hover:border-star/35 hover:bg-star/[.05]">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-7 place-items-center rounded-full bg-star/15 font-display text-xs font-extrabold text-star">0{i + 1}</span>
                    <h3 className="font-display text-lg font-extrabold">{p.title}</h3>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-moon/60">{p.body}</p>
                  <p className="mt-3 truncate text-xs font-semibold text-moon/50 transition-colors group-hover:text-moon/60">e.g. “{p.example}”</p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={500}>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <a href={CHANNEL.url} target="_blank" rel="noopener noreferrer" className="btn-yt">
                <YouTubeIcon size={20} /> Visit the channel <ArrowUpRight size={16} />
              </a>
              <p className="font-hand text-2xl text-star/90">{CHANNEL.tagline}</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
