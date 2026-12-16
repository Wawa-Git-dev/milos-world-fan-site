import { useEffect, useState } from 'react';
import { cn } from '../lib/format';
import { ArrowUp } from './Icons';

const R = 22;
const C = 2 * Math.PI * R;

export function BackToTop() {
  const [progress, setProgress] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? window.scrollY / max : 0);
        setShow(window.scrollY > 700);
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      tabIndex={show ? 0 : -1}
      className={cn(
        'group fixed bottom-4 right-4 z-[60] grid size-12 place-items-center rounded-full bg-night-800/90 shadow-[0_10px_30px_-10px_#000] backdrop-blur-xl transition-all duration-500 hover:bg-night-700 sm:bottom-6 sm:right-6 sm:size-14',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0',
      )}
    >
      <svg aria-hidden viewBox="0 0 50 50" className="absolute inset-0 -rotate-90">
        <circle cx="25" cy="25" r={R} fill="none" stroke="rgb(255 255 255 / .1)" strokeWidth="2.5" />
        <circle cx="25" cy="25" r={R} fill="none" stroke="var(--color-star)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
      </svg>
      <ArrowUp size={20} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
    </button>
  );
}
