import { useEffect, useState } from 'react';
import { cn } from '../lib/format';
import { Avatar } from './Live';

/** Short branded splash: waits for fonts + the hero banner, capped so it never blocks for long. */
export function Loader() {
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const banner = new Image();
    banner.src = '/assets/milo-banner-1280.jpg';
    const ready = Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      banner.decode().catch(() => undefined),
      new Promise((r) => setTimeout(r, 300)),
    ]);
    // never hold the page back for long, even on a slow connection
    const cap = new Promise((r) => setTimeout(r, 900));
    Promise.race([ready, cap]).then(() => setDone(true));
  }, []);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setGone(true), 500);
    return () => clearTimeout(t);
  }, [done]);

  if (gone) return null;
  return (
    <div
      aria-hidden={done}
      role="status"
      aria-label="Loading Milo's World"
      className={cn('fixed inset-0 z-[100] grid place-items-center bg-night-950 transition-opacity duration-500', done && 'pointer-events-none opacity-0')}
    >
      <div className="flex flex-col items-center">
        <span className="relative block size-24">
          <span className="absolute inset-[-10px] rounded-full border-2 border-dashed border-star/40 animate-spin-slow" />
          <span className="block size-full overflow-hidden rounded-full bg-white sketch animate-[bob_1.2s_ease-in-out_infinite]">
            <Avatar size={256} />
          </span>
        </span>
        <p className="mt-8 font-display text-sm font-extrabold uppercase tracking-[0.35em] text-moon/70">
          Entering Milo’s World
        </p>
        <span className="mt-4 block h-[3px] w-40 overflow-hidden rounded-full bg-white/10">
          <span className={cn('block h-full rounded-full bg-star transition-[width] duration-[1600ms] ease-out', done ? 'w-full' : 'w-2/3')} />
        </span>
      </div>
    </div>
  );
}
