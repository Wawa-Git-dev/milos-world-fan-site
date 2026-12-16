import { useEffect, useRef, useState } from 'react';
import { watchUrl } from '../data/channel';
import { useUI } from '../context/UIContext';
import { ago, useNow } from '../context/LiveDataContext';
import { cn, duration, full, longDate } from '../lib/format';
import { ArrowUpRight, CloseIcon, LinkIcon } from './Icons';

export function VideoModal() {
  const { playing, closePlayer, toast } = useUI();
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const now = useNow();

  useEffect(() => {
    if (!playing) return;
    setFrameLoaded(false);
    returnFocus.current = document.activeElement as HTMLElement;
    const sbw = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.paddingRight = `${sbw}px`;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePlayer();
      if (e.key === 'Tab' && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll<HTMLElement>('button, a[href], iframe');
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
      document.documentElement.style.paddingRight = '';
      returnFocus.current?.focus?.();
    };
  }, [playing, closePlayer]);

  if (!playing) return null;
  const isShort = playing.kind === 'short';
  const url = watchUrl(playing);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Link copied', body: 'Paste it anywhere to share the video.', tone: 'success' });
    } catch {
      toast({ title: 'Couldn’t copy automatically', body: url });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-title"
    >
      <div className="absolute inset-0 bg-night-950/90 backdrop-blur-xl animate-[pop-in_.3s_ease_forwards]" onClick={closePlayer} />
      <div
        ref={dialogRef}
        className={cn(
          'relative flex max-h-full w-full flex-col opacity-0 animate-[pop-in_.45s_.05s_cubic-bezier(.2,.7,.2,1)_forwards]',
          isShort ? 'max-w-[min(420px,calc((100dvh-180px)*9/16))]' : 'max-w-[min(1180px,calc((100dvh-200px)*16/9))]',
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="truncate text-xs font-bold uppercase tracking-[0.2em] text-moon/65">
            {isShort ? 'Short' : 'Video'}
            {playing.durationSec !== null && ` · ${duration(playing.durationSec)}`} · {longDate(playing.publishedAt)}
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={closePlayer}
            className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 transition-all hover:rotate-90 hover:bg-white/15"
            aria-label="Close player"
          >
            <CloseIcon />
          </button>
        </div>

        <div className={cn('relative w-full overflow-hidden rounded-card bg-black ring-1 ring-white/10 shadow-[0_50px_120px_-30px_rgb(0_0_0)]', isShort ? 'aspect-[9/16]' : 'aspect-video')}>
          {!frameLoaded && (
            <div className="absolute inset-0 grid place-items-center">
              <span className="size-10 animate-spin rounded-full border-2 border-white/15 border-t-star" />
            </div>
          )}
          <iframe
            key={playing.id}
            className="absolute inset-0 size-full"
            src={`https://www.youtube-nocookie.com/embed/${playing.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title={playing.title}
            onLoad={() => setFrameLoaded(true)}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 id="player-title" className="font-display text-xl font-bold leading-snug sm:text-2xl">{playing.title}</h2>
            <p className="mt-1 text-sm text-moon/65">
              {[
                playing.views !== null ? `${full(playing.views)} views` : null,
                playing.likes !== null ? `${full(playing.likes)} likes` : null,
                ago(playing.publishedAt, now),
              ]
                .filter(Boolean)
                .join(' · ')}
              {playing.statsAt && <span className="text-moon/50"> · stats updated {ago(playing.statsAt, now)}</span>}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={copy} className="btn-ghost !px-4 !py-2.5 !text-sm">
              <LinkIcon size={16} /> Copy link
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn-yt !px-4 !py-2.5 !text-sm">
              Open on YouTube <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
