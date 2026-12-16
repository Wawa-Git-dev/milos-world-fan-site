import { useMemo } from 'react';

/** Fixed, page-wide night sky: drifting aurora blobs and twinkling stars. Purely decorative. */
export function SkyBackdrop() {
  const stars = useMemo(() => {
    // deterministic pseudo-random so SSR/hydration and re-renders stay stable
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 70 }, () => ({
      x: rnd() * 100,
      y: rnd() * 100,
      size: rnd() < 0.15 ? 3 : rnd() < 0.5 ? 2 : 1.25,
      delay: rnd() * 6,
      dur: 3 + rnd() * 5,
      teal: rnd() < 0.35,
    }));
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-night-950">
      <div className="absolute -left-[20%] top-[10%] size-[70vmax] rounded-full bg-dusk/20 blur-[120px] animate-drift" />
      <div className="absolute -right-[25%] top-[45%] size-[60vmax] rounded-full bg-lilac/12 blur-[140px] animate-drift [animation-delay:-8s]" />
      <div className="absolute bottom-[-30%] left-[20%] size-[55vmax] rounded-full bg-meadow/25 blur-[140px] animate-drift [animation-delay:-14s]" />
      {stars.map((st, i) => (
        <span
          key={i}
          className="absolute rounded-full animate-twinkle"
          style={{
            left: `${st.x}%`,
            top: `${st.y}%`,
            width: st.size,
            height: st.size,
            background: st.teal ? 'var(--color-star)' : '#dfe9ff',
            boxShadow: st.size > 2 ? `0 0 8px ${st.teal ? 'var(--color-star)' : '#dfe9ff'}` : undefined,
            animationDelay: `${st.delay}s`,
            animationDuration: `${st.dur}s`,
          }}
        />
      ))}
    </div>
  );
}
