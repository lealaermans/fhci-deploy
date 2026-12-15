import { copy } from '../../content/copy';
import type { Movement } from '../../types';

const symbols: Record<Movement, string> = { up: '▲', down: '▼', new: '★', same: '–' };

/** Arrow / label showing how a gift moved after the last answer. */
export function RankChange({ movement }: { movement: Movement }) {
  return (
    <span className={`rank-change rank-change--${movement}`} title={copy.gift.movement[movement]}>
      <span aria-hidden>{symbols[movement]}</span>
      {movement === 'new' && <span className="rank-change__text">{copy.gift.movement.new}</span>}
      <span className="visually-hidden">{copy.gift.movement[movement]}</span>
    </span>
  );
}
