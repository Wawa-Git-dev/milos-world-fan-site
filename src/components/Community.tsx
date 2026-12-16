import { useRef, useState } from 'react';
import { CHANNEL } from '../data/channel';
import { useUI } from '../context/UIContext';
import { ArrowUpRight, SparkIcon, StarIcon, YouTubeIcon } from './Icons';
import { Reveal } from './Reveal';

interface LitStar {
  id: number;
  x: number;
  y: number;
  size: number;
}

const MAX_STARS = 40;

/**
 * "Light a star" is a purely local, decorative interaction:
 * nothing is sent or saved anywhere, and the UI says so.
 */
export function Community() {
  const { toast } = useUI();
  const [stars, setStars] = useState<LitStar[]>([]);
  const [sparks, setSparks] = useState<LitStar[]>([]);
  const seq = useRef(0);
  const sky = useRef<HTMLDivElement>(null);

  const light = (x: number, y: number) => {
    const id = ++seq.current;
    const size = 20 + Math.random() * 18;
    setStars((s) => [...s.slice(-(MAX_STARS - 1)), { id, x, y, size }]);
    setSparks((s) => [...s, { id, x, y, size }]);
    window.setTimeout(() => setSparks((s) => s.filter((p) => p.id !== id)), 900);
    if (seq.current === 1) toast({ title: 'You lit a star ✦', body: 'Just for you. Nothing is posted or saved.' });
    if (seq.current === 10) toast({ title: 'Ten stars!', body: 'The sky looks better already. Be kind to one another : )', tone: 'success' });
  };

  const onSkyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    light(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
  };

  const onSkyKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      light(10 + Math.random() * 80, 10 + Math.random() * 70);
    }
  };

  return (
    <section id="community" aria-labelledby="community-title" className="relative py-24 sm:py-32">
      <div className="container-x">
        <Reveal>
          <div className="relative overflow-hidden rounded-shell border border-white/10">
            {/* banner sky as the backdrop */}
            <img
              src="/assets/milo-banner-1280.jpg"
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover object-top opacity-60"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-night-950/60 via-night-950/75 to-night-950" />
            <div aria-hidden className="grain absolute inset-0" />

            {/* interactive sky */}
            <div
              ref={sky}
              role="button"
              tabIndex={0}
              aria-label={`Light a star in the sky. ${stars.length} lit so far.`}
              onClick={onSkyClick}
              onKeyDown={onSkyKey}
              className="absolute inset-0 cursor-crosshair focus-visible:outline-offset-[-6px]"
            >
              {stars.map((s) => (
                <StarIcon
                  key={s.id}
                  size={s.size}
                  className="pointer-events-none absolute z-10 text-[#c9fbff] [filter:drop-shadow(0_0_6px_var(--color-star))_drop-shadow(0_0_18px_var(--color-star))]"
                  style={{ left: `${s.x}%`, top: `${s.y}%`, animation: 'lit .6s cubic-bezier(.2,.7,.2,1) forwards' }}
                />
              ))}
              {sparks.map((s) => (
                <SparkIcon
                  key={`sp${s.id}`}
                  size={s.size * 1.6}
                  className="pointer-events-none absolute text-moon"
                  style={{ left: `${s.x}%`, top: `${s.y}%`, animation: 'spark .9s ease-out forwards' }}
                />
              ))}
            </div>

            <div className="pointer-events-none relative px-6 py-20 text-center sm:px-12 sm:py-28 lg:py-36">
              <span className="eyebrow pointer-events-auto">Community</span>
              <h2 id="community-title" className="h-section mx-auto mt-6 max-w-4xl">
                You’re part <br className="hidden sm:block" />
                of the <span className="text-gradient">world.</span>
              </h2>
              <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-moon/70">
                Every view, comment and laugh is what keeps Milo’s World spinning. Wherever you’re watching from, you’re welcome
                here, and there’s always room for one more.
              </p>

              <div className="mx-auto mt-10 inline-block -rotate-2 rounded-3xl border-2 border-black bg-[#3b2a20] px-7 py-4 shadow-[6px_7px_0_#000]">
                <p className="font-hand text-[clamp(1.6rem,3.4vw,2.6rem)] leading-tight text-star">{CHANNEL.tagline}</p>
              </div>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-moon/55">Milo’s message to the community</p>

              <div className="pointer-events-auto mt-10 flex flex-wrap justify-center gap-3">
                <a href={CHANNEL.communityUrl} target="_blank" rel="noopener noreferrer" className="btn-moon">
                  Join the community <ArrowUpRight size={16} />
                </a>
                <a href={CHANNEL.subscribeUrl} target="_blank" rel="noopener noreferrer" className="btn-yt">
                  <YouTubeIcon size={20} /> Subscribe
                </a>
              </div>

              <p className="mt-10 inline-flex items-center gap-2 text-sm text-moon/65">
                <StarIcon size={14} className="text-star" />
                {stars.length === 0 ? 'Tap anywhere in the sky to light a star' : `${seq.current} star${seq.current === 1 ? '' : 's'} lit · stays on this page only`}
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
