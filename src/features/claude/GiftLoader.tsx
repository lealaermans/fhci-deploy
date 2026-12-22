import { useEffect, useRef, useState } from 'react';
import { config } from '../../config';

interface Props {
  /** The answer is in: color the rest in quickly and do the little "ready" plop. */
  done: boolean;
  /** Lines shown one after another while waiting (name already filled in). */
  messages: readonly string[];
  /** Shown when it takes clearly longer than expected. */
  lateMessage: string;
  label: string;
}

/*
 * A coloring page: the gift starts as a black line drawing on white paper and a small
 * pencil colors it in from the bottom up. There is no real progress to measure (it is one
 * call to Claude), so the color follows the expected waiting time at a calm pace: about
 * half full at the usual waiting time, then slower and slower, never past 85% by itself.
 * The lid and the bow are left for the end: once the answer is in, the rest fills up fast.
 */

const VIEW_TOP = -6;
const FILL_FROM = 112; // just below the box: nothing colored
const FILL_TO = 4; // just above the bow: everything colored
const MAX_BEFORE_DONE = 0.85;
/** How full the gift is at the usual waiting time (config.loaderExpectedMs). */
const AT_EXPECTED = 0.5;
const FINISH_FILL_MS = 400;
const MIN_MESSAGE_MS = 3500;
const PACE = -Math.log(1 - AT_EXPECTED / MAX_BEFORE_DONE);

const ease = (x: number) => 1 - (1 - x) ** 3;

/** Small deterministic wobble in [-1, 1] for the hand-colored edge. */
const wobble = (i: number, seed: number) => {
  const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

/** Top edge of the colored area: a scribbly zigzag, like marker strokes. */
function edgePath(y: number, seed: number, calm: boolean): string {
  const amp = calm ? 0 : 2.2;
  const points: string[] = [];
  for (let x = -6, i = 0; x <= 126; x += 6, i++) {
    const dy = (i % 2 ? amp : -amp) + wobble(i, seed) * amp * 0.6;
    points.push(`${x} ${(y + dy).toFixed(2)}`);
  }
  return `M-6 126 L${points.join(' L')} L126 126 Z`;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function GiftLoader({ done, messages, lateMessage, label }: Props) {
  const reduced = usePrefersReducedMotion();
  const startedAt = useRef(performance.now());
  const doneAt = useRef<{ at: number; from: number } | null>(null);
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    let frame = requestAnimationFrame(function tick(t) {
      setNow(t);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const elapsed = now - startedAt.current;
  const expected = config.loaderExpectedMs;
  const waiting = MAX_BEFORE_DONE * (1 - Math.exp((-PACE * elapsed) / expected));
  if (done && !doneAt.current) doneAt.current = { at: now, from: waiting };
  const progress = doneAt.current
    ? doneAt.current.from + (1 - doneAt.current.from) * ease(Math.min(1, (now - doneAt.current.at) / FINISH_FILL_MS))
    : waiting;

  const fillY = FILL_FROM - progress * (FILL_FROM - FILL_TO);
  const seed = Math.floor(elapsed / 110); // the "hand" moves ~9 times per second
  const pencilX = 60 + 34 * Math.sin((2 * Math.PI * elapsed) / 1500);

  // The text stops changing once the answer is in.
  const textAt = doneAt.current ? doneAt.current.at - startedAt.current : elapsed;
  const messageMs = Math.max(MIN_MESSAGE_MS, expected / messages.length);
  const message = textAt > expected * 1.3 ? lateMessage : messages[Math.min(Math.floor(textAt / messageMs), messages.length - 1)];

  return (
    <div
      className={`gift-loader ${done ? 'is-done' : ''} ${reduced ? 'is-calm' : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      aria-valuetext={message}
    >
      <svg className="gift-loader__art" viewBox={`0 ${VIEW_TOP} 120 126`} aria-hidden="true">
        <defs>
          <pattern id="gift-loader-paper" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#c8553d" />
            <circle cx="2.5" cy="2.5" r="1.3" fill="#f6e1dc" />
            <circle cx="7.5" cy="7.5" r="1.3" fill="#f6e1dc" />
          </pattern>
          <clipPath id="gift-loader-colored">
            <path d={edgePath(fillY, seed, reduced)} />
          </clipPath>
        </defs>

        <line className="gift-loader__ground" x1="10" y1="111" x2="110" y2="111" />

        <g className="gift-loader__gift">
          {/* white paper */}
          <g fill="#ffffff">
            <GiftShapes />
          </g>
          {/* colored in so far */}
          <g clipPath="url(#gift-loader-colored)">
            <rect x="22" y="52" width="76" height="56" rx="3" fill="url(#gift-loader-paper)" />
            <rect x="16" y="40" width="88" height="14" rx="3" fill="#a9442f" />
            <rect x="54" y="40" width="12" height="68" fill="#e0b04f" />
            <path d={BOW_LEFT} fill="#e0b04f" />
            <path d={BOW_RIGHT} fill="#e0b04f" />
            <ellipse cx="60" cy="40" rx="5.5" ry="4.5" fill="#c9962f" />
          </g>
          {/* the line drawing stays on top, as on a coloring page */}
          <g className="gift-loader__lines">
            <GiftShapes />
          </g>
        </g>

        <g className="gift-loader__sparks">
          <path d="M33 22 L25 15" />
          <path d="M60 10 L60 0" />
          <path d="M87 22 L95 15" />
        </g>

        {!reduced && (
          <g className="gift-loader__pencil" transform={`translate(${pencilX.toFixed(2)} ${fillY.toFixed(2)}) rotate(28)`}>
            <path d="M0 0 L-3.2 -8 L3.2 -8 Z" fill="#f3dcb8" />
            <path d="M0 0 L-1.3 -3.2 L1.3 -3.2 Z" fill="#c8553d" />
            <rect x="-3.2" y="-28" width="6.4" height="20" fill="#c8553d" />
            <rect x="-3.2" y="-32" width="6.4" height="4" fill="#e0b04f" />
            <path d="M0 0 L-3.2 -8 L-3.2 -32 L3.2 -32 L3.2 -8 Z M-3.2 -8 L3.2 -8 M-3.2 -28 L3.2 -28" className="gift-loader__pencil-lines" />
          </g>
        )}
      </svg>

      <p className="gift-loader__message" key={message} aria-hidden="true">{message}</p>
    </div>
  );
}

const BOW_LEFT = 'M60 40 C 50 16, 28 20, 38 35 C 42 40, 52 41, 60 40 Z';
const BOW_RIGHT = 'M60 40 C 70 16, 92 20, 82 35 C 78 40, 68 41, 60 40 Z';

function GiftShapes() {
  return (
    <>
      <rect x="22" y="52" width="76" height="56" rx="3" />
      <rect x="16" y="40" width="88" height="14" rx="3" />
      <rect x="54" y="40" width="12" height="68" />
      <path d={BOW_LEFT} />
      <path d={BOW_RIGHT} />
      <ellipse cx="60" cy="40" rx="5.5" ry="4.5" />
    </>
  );
}
