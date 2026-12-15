import type { Movement, RankedGift, ScoredGift } from '../types';

/**
 * Compare the current top N with the ranking from before the last answer,
 * so the UI can show arrows, "new" labels and highlight what changed.
 */
export function withMovement(current: ScoredGift[], previous: ScoredGift[], topN: number): RankedGift[] {
  const previousIndex = new Map(previous.map((s, i) => [s.gift.id, i]));

  return current.slice(0, topN).map((scored, i) => {
    const rank = i + 1;
    const prevIdx = previousIndex.get(scored.gift.id);
    const previousRank = prevIdx === undefined ? null : prevIdx + 1;
    const prevScored = prevIdx === undefined ? undefined : previous[prevIdx];

    let movement: Movement;
    if (previousRank === null || previousRank > topN) movement = 'new';
    else if (previousRank > rank) movement = 'up';
    else if (previousRank < rank) movement = 'down';
    else movement = 'same';

    return {
      ...scored,
      rank,
      previousRank,
      movement,
      matchDelta: prevScored ? scored.matchPercent - prevScored.matchPercent : 0,
    };
  });
}

/** Gifts that dropped out of the top N because of the last answer. */
export function droppedOut(current: ScoredGift[], previous: ScoredGift[], topN: number): ScoredGift[] {
  const currentTop = new Set(current.slice(0, topN).map((s) => s.gift.id));
  return previous.slice(0, topN).filter((s) => !currentTop.has(s.gift.id));
}
