import { useEffect, useRef, useState } from 'react';
import { CHANNEL } from '../data/channel';
import { cn } from '../lib/format';
import { CloseIcon, MenuIcon, YouTubeIcon } from './Icons';
import { Avatar } from './Live';

export const NAV = [
  { id: 'home', label: 'Home' },
  { id: 'videos', label: 'Videos' },
  { id: 'about', label: 'About' },
  { id: 'socials', label: 'Socials' },
  { id: 'community', label: 'Community' },
] as const;

/** Which nav section is currently under the top third of the viewport. */
function useScrollSpy(ids: readonly string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const onScroll = () => {
      const probe = window.innerHeight * 0.35;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= probe) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ids]);
  return active;
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const active = useScrollSpy(NAV.map((n) => n.id));
  const lastY = useRef(0);
  const linksRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });
  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      setHidden(y > 500 && y > lastY.current + 4);
      if (y < lastY.current - 4) setHidden(false);
      lastY.current = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // sliding active indicator
  useEffect(() => {
    const measure = () => {
      const el = linksRef.current?.querySelector<HTMLAnchorElement>(`[data-id="${active}"]`);
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [active]);

  // mobile menu: lock scroll, close on Esc / resize to desktop
  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onResize = () => window.innerWidth >= 1024 && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      menuBtn.current?.focus();
    };
  }, [open]);

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-all duration-500',
          hidden && !open ? '-translate-y-full' : 'translate-y-0',
        )}
      >
        <div className={cn('container-x transition-all duration-500', scrolled ? 'pt-3' : 'pt-5')}>
          <nav
            aria-label="Main"
            className={cn(
              'flex items-center justify-between rounded-full py-2 pl-2 pr-2 transition-all duration-500',
              scrolled ? 'glass bg-night-900/70' : 'border border-transparent',
            )}
          >
            <a href="#home" className="group flex items-center gap-3 rounded-full pr-3" aria-label="Milo's World, back to top">
              <span className="relative block size-10 overflow-hidden rounded-full bg-white ring-2 ring-black transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110">
                <Avatar size={128} />
              </span>
              <span className="font-display text-[17px] font-extrabold tracking-tight">
                MILO’S <span className="text-star">WORLD</span>
              </span>
              <span className="hidden rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-moon/70 sm:inline">
                Fan concept
              </span>
            </a>

            <div ref={linksRef} className="relative hidden items-center lg:flex">
              <span
                aria-hidden
                className={cn(
                  'absolute top-0 h-full rounded-full bg-white/[.08] transition-all duration-500 ease-[cubic-bezier(.3,.9,.3,1)]',
                  !pill.ready && 'opacity-0',
                )}
                style={{ left: pill.left, width: pill.width }}
              />
              {NAV.map((n) => (
                <a
                  key={n.id}
                  data-id={n.id}
                  href={`#${n.id}`}
                  aria-current={active === n.id ? 'true' : undefined}
                  className={cn(
                    'relative rounded-full px-4 py-2 text-sm font-bold transition-colors',
                    active === n.id ? 'text-moon' : 'text-moon/60 hover:text-moon',
                  )}
                >
                  {n.label}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <a
                href={CHANNEL.subscribeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-yt hidden !px-5 !py-2.5 !text-sm sm:inline-flex"
              >
                <YouTubeIcon size={18} /> Subscribe
              </a>
              <button
                ref={menuBtn}
                type="button"
                className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/5 lg:hidden"
                aria-label={open ? 'Close menu' : 'Open menu'}
                aria-expanded={open}
                aria-controls="mobile-menu"
                onClick={() => setOpen((o) => !o)}
              >
                {open ? <CloseIcon /> : <MenuIcon />}
              </button>
            </div>
          </nav>
        </div>
      </header>

      {/* Mobile menu */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        className={cn(
          'fixed inset-0 z-40 lg:hidden transition-[opacity,visibility] duration-500',
          open ? 'visible opacity-100' : 'invisible opacity-0',
        )}
      >
        <div className="absolute inset-0 bg-night-950/95 backdrop-blur-2xl" onClick={() => setOpen(false)} />
        <div className="relative flex h-full flex-col justify-between px-6 pb-10 pt-28">
          <ul className="space-y-1">
            {NAV.map((n, i) => (
              <li
                key={n.id}
                className={cn('transition-all duration-500', open ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0')}
                style={{ transitionDelay: open ? `${100 + i * 60}ms` : '0ms' }}
              >
                <a
                  href={`#${n.id}`}
                  tabIndex={open ? 0 : -1}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-baseline gap-4 py-2 font-display text-5xl font-extrabold uppercase tracking-tight',
                    active === n.id ? 'text-star' : 'text-moon',
                  )}
                >
                  <span className="font-sans text-xs font-bold text-moon/55">0{i + 1}</span>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          <div
            className={cn('space-y-4 transition-all delay-300 duration-500', open ? 'opacity-100' : 'opacity-0')}
          >
            <a href={CHANNEL.subscribeUrl} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1} className="btn-yt w-full">
              <YouTubeIcon size={20} /> Subscribe on YouTube
            </a>
            <p className="text-center text-xs text-moon/60">Unofficial fan concept · not affiliated with Milo</p>
          </div>
        </div>
      </div>
    </>
  );
}
