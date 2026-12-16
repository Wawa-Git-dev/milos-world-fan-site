import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from './useInView';

/**
 * Animates toward `target`: from 0 the first time `start` is true, then from the
 * currently shown value to each new real value the server reports. It only ever
 * interpolates between two real numbers; it never invents intermediate "live" values.
 */
export function useCountUp(target: number | null, start: boolean, ms = 1800) {
  const [value, setValue] = useState(0);
  const shown = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    if (!start || target === null) return;
    const from = shown.current;
    if (from === target) return;
    const snap = () => {
      shown.current = target;
      setValue(target);
    };
    // background tabs pause requestAnimationFrame: show the real value straight away
    if (prefersReducedMotion() || document.visibilityState === 'hidden') return snap();
    const duration = from === 0 ? ms : Math.min(ms, 1200); // updates animate a little quicker
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      const v = from + (target - from) * eased;
      shown.current = p === 1 ? target : v;
      setValue(shown.current);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(tick);
    // safety net: if frames get throttled mid-animation, land on the real value anyway
    const guard = window.setTimeout(() => {
      cancelAnimationFrame(raf.current);
      snap();
    }, duration + 400);
    return () => {
      cancelAnimationFrame(raf.current);
      window.clearTimeout(guard);
    };
  }, [target, start, ms]);

  return value;
}
