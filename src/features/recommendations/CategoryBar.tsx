import { categoryDisplay } from '../../data/categories';
import { copy } from '../../content/copy';
import type { ProductLabelWeights } from '../../types';

/** Stacked colour bar: what the gift is made of, per category (colours match the donut legend). */
export function CategoryBar({ weights }: { weights: ProductLabelWeights }) {
  const parts = positiveCategories(weights);
  const description = parts.map((c) => `${c.label} ${Math.round((weights[c.id] ?? 0) * 100)}%`).join(', ');

  return (
    <div className="category-bar" role="img" aria-label={`${copy.gift.compositionLabel}: ${description}`}>
      {parts.map((c) => (
        <span
          key={c.id}
          className="category-bar__part"
          style={{ flexGrow: weights[c.id], background: c.color }}
          title={`${c.label} ${Math.round((weights[c.id] ?? 0) * 100)}%`}
        />
      ))}
    </div>
  );
}

/** Legend with percentages for one gift (back of the flip card on the results screen). */
export function CategoryBreakdown({ weights }: { weights: ProductLabelWeights }) {
  return (
    <ul className="legend">
      {positiveCategories(weights).map((c) => (
          <li key={c.id}>
            <span className="legend__swatch" style={{ background: c.color }} />
            <span className="legend__label">{c.label}</span>
            <span className="legend__value">{Math.round((weights[c.id] ?? 0) * 100)}%</span>
          </li>
        ))}
    </ul>
  );
}

function positiveCategories(weights: ProductLabelWeights) {
  return Object.keys(weights)
    .filter((label) => weights[label] > 0)
    .sort((a, b) => weights[b] - weights[a])
    .map(categoryDisplay);
}
