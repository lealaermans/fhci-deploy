import { copy } from '../../content/copy';

/** Separate per-gift match score (feedback: users want to see how well a gift fits). */
export function MatchBadge({ percent, delta = 0 }: { percent: number; delta?: number }) {
  return (
    <span className="match" title={copy.gift.matchHint}>
      {copy.gift.match(percent)}
      {delta !== 0 && (
        <span className={`match__delta ${delta > 0 ? 'is-up' : 'is-down'}`}>
          {delta > 0 ? `+${delta}` : delta}
        </span>
      )}
    </span>
  );
}
