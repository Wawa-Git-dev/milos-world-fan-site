import { useEffect, useRef, useState } from 'react';
import type { DatasetState } from '../../shared/types';
import { ago, isFresh, useLiveData, useNow } from '../context/LiveDataContext';
import { useCountUp } from '../hooks/useCountUp';
import { AVATAR_FALLBACK } from '../data/channel';
import { cn } from '../lib/format';

/* ───────────── animated number ───────────── */

export function AnimatedNumber({
  value,
  format,
  start = true,
  className,
}: {
  value: number | null;
  format: (n: number) => string;
  start?: boolean;
  className?: string;
}) {
  const n = useCountUp(value, start);
  const prev = useRef(value);
  const [bump, setBump] = useState(false);

  // brief glow when a refresh brings a different real value
  useEffect(() => {
    if (prev.current !== null && value !== null && prev.current !== value) {
      setBump(true);
      const t = window.setTimeout(() => setBump(false), 1400);
      prev.current = value;
      return () => window.clearTimeout(t);
    }
    prev.current = value;
  }, [value]);

  return (
    <span className={cn('tabular-nums transition-[text-shadow,color] duration-700', bump && 'text-star [text-shadow:0_0_24px_rgb(127_227_236/.65)]', className)}>
      {value === null ? '—' : format(n)}
    </span>
  );
}

/* ───────────── status pill ───────────── */

type Tone = 'live' | 'updating' | 'stale' | 'error' | 'loading' | 'off';

const toneClass: Record<Tone, string> = {
  live: 'border-emerald-400/30 bg-emerald-400/[.08] text-emerald-200',
  updating: 'border-star/30 bg-star/[.08] text-star',
  stale: 'border-amber-300/30 bg-amber-300/[.08] text-amber-100',
  error: 'border-rose-400/35 bg-rose-400/[.08] text-rose-100',
  loading: 'border-white/15 bg-white/[.05] text-moon/70',
  off: 'border-white/15 bg-white/[.05] text-moon/60',
};
const dotClass: Record<Tone, string> = {
  live: 'bg-emerald-400',
  updating: 'bg-star',
  stale: 'bg-amber-300',
  error: 'bg-rose-400',
  loading: 'bg-moon/50',
  off: 'bg-moon/40',
};

/** Derives one honest status for a dataset, combining server freshness and browser connectivity. */
export function useDatasetStatus(pick: (s: NonNullable<ReturnType<typeof useLiveData>['snapshot']>['status']) => DatasetState) {
  const { snapshot, connection, fetching } = useLiveData();
  const now = useNow();
  const d = snapshot ? pick(snapshot.status) : undefined;
  let tone: Tone;
  let label: string;
  if (!snapshot) {
    tone = connection === 'error' ? 'error' : 'loading';
    label = connection === 'error' ? 'Connection error' : 'Connecting…';
  } else if (connection === 'error') {
    tone = 'error';
    label = `Connection error · showing data from ${ago(d?.updatedAt, now)}`;
  } else if (
    (fetching && connection === 'loading') ||
    // the server is mid-refresh with YouTube right now
    (d?.lastAttemptAt && !d.error && (!d.updatedAt || d.lastAttemptAt > d.updatedAt) && now - Date.parse(d.lastAttemptAt) < 30_000)
  ) {
    tone = 'updating';
    label = 'Updating…';
  } else if (!d?.updatedAt) {
    tone = d?.error ? 'error' : 'loading';
    label = d?.error ? 'YouTube unavailable · retrying' : 'Waiting for first update';
  } else if (!isFresh(d, now) || d.error) {
    tone = 'stale';
    label = `Last updated ${ago(d.updatedAt, now)}${d.error ? ' · retrying' : ''}`;
  } else {
    tone = 'live';
    label = `Live data · updated ${ago(d.updatedAt, now)}`;
  }
  return { tone, label, dataset: d, now };
}

export function StatusPill({ tone, label, className, title }: { tone: Tone; label: string; className?: string; title?: string }) {
  return (
    <span
      role="status"
      title={title}
      className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold backdrop-blur-md', toneClass[tone], className)}
    >
      <span className="relative flex size-2">
        {(tone === 'live' || tone === 'updating') && <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60', dotClass[tone])} />}
        <span className={cn('relative inline-flex size-2 rounded-full', dotClass[tone])} />
      </span>
      {label}
    </span>
  );
}

export function LiveBadge({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full bg-yt/90 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white shadow-[0_0_18px_rgb(255_0_51/.55)]', className)}>
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex size-1.5 rounded-full bg-white" />
      </span>
      Live
    </span>
  );
}

export const Spinner = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn('inline-block size-4 animate-spin rounded-full border-2 border-white/15 border-t-star', className)} />
);

/* ───────────── avatar ───────────── */

/**
 * Channel profile picture via /api/avatar (fetched from YouTube and cached server-side),
 * falling back to the bundled copy so a broken image icon never appears.
 */
export function Avatar({ size, className, alt = '' }: { size: 128 | 256 | 480 | 900; className?: string; alt?: string }) {
  const [src, setSrc] = useState(`/api/avatar/${size}`);
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      decoding="async"
      onError={() => src !== AVATAR_FALLBACK[size] && setSrc(AVATAR_FALLBACK[size])}
      className={cn('size-full object-cover object-center', className)}
    />
  );
}
