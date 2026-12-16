import { useEffect, useRef, useState } from 'react';
import { SOCIALS, type Social } from '../data/channel';
import { useUI } from '../context/UIContext';
import { ArrowUpRight, LinkIcon, socialIcon } from './Icons';
import { Reveal, SectionHeader } from './Reveal';
import { cn, full } from '../lib/format';
import { BusinessContact } from './BusinessContact';

interface DiscordCounts {
  members: number | null;
  online: number | null;
}

/** Live member / online counts from our own /api/discord (the browser never calls Discord). */
function useDiscordCounts() {
  const [counts, setCounts] = useState<DiscordCounts | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/discord', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: DiscordCounts | null) => j && (j.members !== null || j.online !== null) && setCounts(j))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);
  return counts;
}

function DiscordLive() {
  const c = useDiscordCounts();
  if (!c) return null; // graceful: no badge rather than a broken one
  return (
    <p className="mt-3 inline-flex animate-[pop-in_.5s_ease] items-center gap-2 rounded-full border border-white/10 bg-night-950/50 px-3 py-1.5 text-xs font-bold text-moon/80">
      {c.online !== null && (
        <>
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#23A55A] opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-[#23A55A]" />
          </span>
          <span className="tabular-nums">{full(c.online)} online</span>
        </>
      )}
      {c.online !== null && c.members !== null && <span className="text-moon/40">·</span>}
      {c.members !== null && <span className="tabular-nums">{full(c.members)} members</span>}
    </p>
  );
}

function SocialCard({ s, i, className }: { s: Social; i: number; className?: string }) {
  const { toast } = useUI();
  const ref = useRef<HTMLDivElement>(null);
  const Icon = socialIcon[s.id];
  const c = `#${s.color}`;

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    el.style.setProperty('--mx', `${px}px`);
    el.style.setProperty('--my', `${py}px`);
    if (e.pointerType === 'mouse') {
      el.style.transform = `perspective(1000px) rotateX(${(0.5 - py / r.height) * 8}deg) rotateY(${(px / r.width - 0.5) * 8}deg) translateY(-6px)`;
    }
  };
  const onLeave = () => ref.current && (ref.current.style.transform = '');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(s.url);
      toast({ title: `${s.platform} link copied`, body: s.url.replace(/^https?:\/\/(www\.)?/, ''), tone: 'success' });
    } catch {
      toast({ title: 'Couldn’t copy automatically', body: s.url });
    }
  };

  return (
    <Reveal delay={i * 90} className={cn('h-full', className)}>
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="group relative flex h-full flex-col overflow-hidden rounded-panel border border-white/[.08] bg-night-900/70 p-7 backdrop-blur-xl transition-[transform,border-color] duration-300 ease-out hover:border-white/20"
        style={{ ['--c' as string]: c }}
      >
        {/* brand-colour spotlight */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          style={{ background: `radial-gradient(380px circle at var(--mx,50%) var(--my,50%), ${c}2e, transparent 55%)` }}
        />
        <span aria-hidden className="absolute -right-16 -top-16 size-48 rounded-full opacity-20 blur-3xl transition-all duration-700 group-hover:scale-125 group-hover:opacity-40" style={{ background: c }} />

        <div className="relative flex items-start justify-between">
          <span
            className="grid size-16 place-items-center rounded-2xl text-night-950 shadow-lg transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110"
            style={{ background: c, boxShadow: `0 16px 40px -12px ${c}` }}
          >
            <Icon size={30} />
          </span>
          <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-moon/70">{s.label}</span>
        </div>

        <div className="relative mt-8">
          <h3 className="font-display text-3xl font-extrabold tracking-tight">{s.platform}</h3>
          <p className="mt-1 font-semibold" style={{ color: c }}>
            {s.handle}
          </p>
          {s.id === 'discord' && <DiscordLive />}
          <p className="mt-4 text-[15px] leading-relaxed text-moon/60">{s.blurb}</p>
        </div>

        <div className="relative mt-auto flex items-center gap-2 pt-8">
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn flex-1 !py-3 text-night-950 hover:brightness-110"
            style={{ background: c }}
          >
            {s.cta} <ArrowUpRight size={16} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${s.platform} link`}
            className="grid size-12 shrink-0 place-items-center rounded-full border border-white/15 text-moon/70 transition-colors hover:border-white/40 hover:text-moon"
          >
            <LinkIcon size={18} />
          </button>
        </div>
      </div>
    </Reveal>
  );
}

export function Socials() {
  return (
    <section id="socials" aria-labelledby="socials-title" className="relative py-24 sm:py-32">
      <div className="container-x">
        <SectionHeader
          eyebrow="Follow along"
          title={
            <span id="socials-title">
              Find Milo <span className="text-gradient">everywhere.</span>
            </span>
          }
          lede="YouTube, TikTok, Spotify and Merch come straight from the Links section of Milo’s YouTube channel, plus the Milo’s World community Discord."
        />
        {/* three across, then two wider cards; on tablets the odd one out spans the row */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {SOCIALS.map((s, i) => (
            <SocialCard
              key={s.id}
              s={s}
              i={i}
              className={cn(i < 3 ? 'lg:col-span-2' : 'lg:col-span-3', i === SOCIALS.length - 1 && SOCIALS.length % 2 === 1 && 'sm:max-lg:col-span-2')}
            />
          ))}
        </div>
        <BusinessContact />
        <Reveal delay={200}>
          <p className="mt-8 text-sm text-moon/55">
            Milo’s channel doesn’t link an Instagram or Facebook account, so neither is listed here.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
