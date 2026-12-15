import { useEffect, useRef, useState } from 'react';
import type { ProductLabelWeights } from '../../types';

const DURATION_MS = 500;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * Tweens the whole share vector at once, frame by frame. CSS transitions on
 * each SVG segment ran out of sync, so new colours slid across the others;
 * redrawing the full ring from one interpolated vector keeps segments touching.
 */
export function useAnimatedShares(target: ProductLabelWeights): ProductLabelWeights {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);

  useEffect(() => {
    const from = shownRef.current;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      shownRef.current = target;
      setShown(target);
      return;
    }

    const labels = new Set([...Object.keys(from), ...Object.keys(target)]);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = easeOutCubic(Math.min(1, (now - start) / DURATION_MS));
      const next = Object.fromEntries(
        Array.from(labels, (id) => [id, (from[id] ?? 0) + ((target[id] ?? 0) - (from[id] ?? 0)) * t]),
      );
      shownRef.current = t < 1 ? next : target;
      setShown(shownRef.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
