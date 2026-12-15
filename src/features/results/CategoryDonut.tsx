import { useState } from 'react';
import { InfoButton } from '../../components/InfoButton';
import { copy } from '../../content/copy';
import { categoryDisplay } from '../../data/categories';
import type { ProductLabelWeights } from '../../types';
import { useAnimatedShares } from './useAnimatedShares';

interface Props {
  shares: ProductLabelWeights;
  /** compact = live band (legend under donut); wide = results (legend in 2 columns next to it, with (i)). */
  variant: 'compact' | 'wide';
  centerLabel: string;
  title?: string;
  hint?: string;
}

/** Donut of the recipient's interests + legend. Labelled in the centre so it's clear what it shows. */
export function CategoryDonut({ shares, variant, centerLabel, title, hint }: Props) {
  const [showHint, setShowHint] = useState(false);
  const animated = useAnimatedShares(shares);
  const radius = 60;
  const labels = Object.keys(shares);
  const legendItems = labels.filter((id) => shares[id] > 0 || variant === 'wide').map(categoryDisplay);

  // Each colour is its own arc path, redrawn every frame from one animated
  // vector. (Dashed circles left a notch at 12 o'clock where the circle closes,
  // and per-segment CSS transitions made new colours slide over the others.)
  let start = 0;
  const allLabels = [...new Set([...labels, ...Object.keys(animated)])].sort();
  const segments = allLabels.map(categoryDisplay).map((c) => {
    const fraction = Math.max(0, animated[c.id] ?? 0);
    const seg = { c, d: arcPath(start, start + fraction, radius) };
    start += fraction;
    return seg;
  });

  return (
    <figure className={`donut donut--${variant}`}>
      {title && <h2 className="visually-hidden">{title}</h2>}
      <svg viewBox="0 0 160 160" className="donut__chart" role="img" aria-label={title ?? centerLabel}>
        <circle cx="80" cy="80" r={radius} fill="none" stroke="var(--track)" strokeWidth="22" />
        {segments.map(({ c, d }) =>
          d ? (
            <path key={c.id} className="donut__segment" d={d} fill="none" stroke={c.color} strokeWidth="22">
              <title>{`${c.label}: ${Math.round((shares[c.id] ?? 0) * 100)}%`}</title>
            </path>
          ) : null,
        )}
        <text x="80" y="84" textAnchor="middle" className="donut__center">{centerLabel}</text>
      </svg>

      <ul className="legend donut__legend">
        {legendItems.map((c) => (
          <li key={c.id}>
            <span className="legend__swatch" style={{ background: c.color }} />
            <span className="legend__label">{c.label}</span>
            {variant === 'wide' && <span className="legend__value">{Math.round((shares[c.id] ?? 0) * 100)}%</span>}
          </li>
        ))}
      </ul>

      {variant === 'wide' && hint && (
        <>
          <InfoButton className="donut__info" label={copy.results.profileInfo} onClick={() => setShowHint(!showHint)} active={showHint} />
          {showHint && <figcaption className="donut__hint">{hint}</figcaption>}
        </>
      )}
    </figure>
  );
}

/** SVG arc from fraction `from` to `to` of the circle, clockwise from 12 o'clock. */
function arcPath(from: number, to: number, r: number, cx = 80, cy = 80): string | null {
  const span = Math.min(to, 1) - from;
  if (span <= 0.0005) return null;
  const point = (f: number) => {
    const a = 2 * Math.PI * f;
    return `${(cx + r * Math.sin(a)).toFixed(3)} ${(cy - r * Math.cos(a)).toFixed(3)}`;
  };
  // A single arc can't draw a full circle: split it in two halves.
  if (span >= 0.9995) return `M ${point(0)} A ${r} ${r} 0 1 1 ${point(0.5)} A ${r} ${r} 0 1 1 ${point(0)}`;
  return `M ${point(from)} A ${r} ${r} 0 ${span > 0.5 ? 1 : 0} 1 ${point(from + span)}`;
}
