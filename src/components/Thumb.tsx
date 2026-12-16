import { useState } from 'react';
import { shortThumb, thumb, type Video } from '../data/channel';
import { cn } from '../lib/format';

/**
 * Real YouTube thumbnail with a fallback chain.
 * YouTube serves a 120×90 grey placeholder (not a 404) when maxres is missing,
 * so we also check the natural width on load.
 */
export function Thumb({ video, className, eager = false }: { video: Video; className?: string; eager?: boolean }) {
  // Shorts get the vertical frame first; otherwise the URL YouTube reported, then standard sizes.
  const reported = video.thumbnail ? [video.thumbnail] : [];
  const chain = [
    ...new Set(
      video.kind === 'short'
        ? [shortThumb(video.id), ...reported, thumb(video.id, 'hq')]
        : [...reported, thumb(video.id, 'maxres'), thumb(video.id, 'sd'), thumb(video.id, 'hq')],
    ),
  ];
  const [i, setI] = useState(0);
  const [loaded, setLoaded] = useState(false);
  // a refreshed thumbnail URL restarts the chain
  const key = chain.join('|');
  const [prevKey, setPrevKey] = useState(key);
  if (prevKey !== key) {
    setPrevKey(key);
    setI(0);
    setLoaded(false);
  }
  const next = () => setI((n) => (n < chain.length - 1 ? n + 1 : n));

  return (
    <span className={cn('relative block overflow-hidden bg-night-800', className)}>
      {!loaded && <span aria-hidden className="absolute inset-0 animate-pulse bg-gradient-to-br from-night-700 to-night-800" />}
      <img
        src={chain[i]}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth <= 120 && i < chain.length - 1) return next();
          setLoaded(true);
        }}
        onError={next}
        className={cn('size-full object-cover transition-[opacity,transform] duration-700', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </span>
  );
}
