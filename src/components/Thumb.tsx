import { useState } from 'react';
import { shortThumb, thumb, type Video } from '../data/channel';
import { cn } from '../lib/format';

/**
 * Real YouTube thumbnail with a fallback chain.
 *
 * Long-form videos get a srcset so a 300px card loads YouTube's 320/640px renditions
 * instead of the 1280px one (about 12–58 KB instead of ~140 KB). `sizes` should describe
 * how wide the image is drawn. Shorts only exist vertically at full size, so they keep one URL.
 *
 * YouTube serves a 120×90 grey placeholder (not a 404) when maxres is missing; it is 4:3
 * where a real maxres frame is 16:9, so that is how a placeholder is recognised.
 */
export function Thumb({
  video,
  className,
  eager = false,
  sizes = '(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw',
}: {
  video: Video;
  className?: string;
  eager?: boolean;
  sizes?: string;
}) {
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

  const src = chain[i];
  // mq (320×180) and sd (640×480, letterboxed; object-cover trims the bars) always exist.
  const srcSet =
    video.kind !== 'short' && /\/(maxres|hq720)/.test(src)
      ? `${thumb(video.id, 'mq')} 320w, ${thumb(video.id, 'sd')} 640w, ${src} 1280w`
      : undefined;

  return (
    <span className={cn('relative block overflow-hidden bg-night-800', className)}>
      {!loaded && <span aria-hidden className="absolute inset-0 animate-pulse bg-gradient-to-br from-night-700 to-night-800" />}
      <img
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        decoding="async"
        onLoad={(e) => {
          const img = e.currentTarget;
          const placeholder = /maxresdefault|hq720/.test(img.currentSrc) && img.naturalWidth / img.naturalHeight < 1.5;
          if (placeholder && i < chain.length - 1) return next();
          setLoaded(true);
        }}
        onError={next}
        className={cn('size-full object-cover transition-[opacity,transform] duration-700', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </span>
  );
}
