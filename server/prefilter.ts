import { ageGroupById, budgetSlider, hobbyById } from '../src/data/about.js';
import type { AboutRecipient, Gift, ProductLabelWeights } from '../src/types';
import { COMBO_BONUS, N_CANDIDATES, PREFILTER_LIMIT } from './config.js';

/** Labels we never offer to minors, whatever the model says. */
const ADULT_ONLY_LABELS = new Set(['Bar & cocktails']);

/** Same price window as the existing app: 30% below to 5% above the chosen budget. */
export function priceWindow(budgetMax: number | null): { min: number; max: number } | null {
  if (budgetMax === null) return null;
  const cents = Math.round(budgetMax * 100);
  return {
    min: Math.ceil((cents * (100 - budgetSlider.belowPercent)) / 100) / 100,
    max: Math.floor((cents * (100 + budgetSlider.abovePercent)) / 100) / 100,
  };
}

export function fitsAgeAndBudget(gift: Gift, about: AboutRecipient): boolean {
  const age = ageGroupById[about.ageGroupId];
  if (age) {
    if (gift.ageMin !== undefined && gift.ageMin > age.max) return false;
    if (gift.ageMax !== undefined && gift.ageMax < age.min) return false;
    if (age.max < 18 && Object.keys(gift.productLabelWeights ?? {}).some((l) => ADULT_ONLY_LABELS.has(l))) return false;
  }
  const window = priceWindow(about.budgetMax);
  return !window || (gift.price >= window.min && gift.price <= window.max);
}

/** Product labels that belong to the chosen hobbies (from src/data/about.ts). */
export function hobbyLabels(about: AboutRecipient): ProductLabelWeights {
  const out: ProductLabelWeights = {};
  for (const id of about.hobbyIds) {
    for (const [label, w] of Object.entries(hobbyById[id]?.productLabels ?? {})) out[label] = Math.max(out[label] ?? 0, w);
  }
  return out;
}

export function labelOverlap(gift: Gift, preferences: ProductLabelWeights): number {
  return Object.entries(gift.productLabelWeights ?? {}).reduce((t, [label, w]) => t + w * (preferences[label] ?? 0), 0);
}

/**
 * Hobby match for the prefilter. A gift that touches several chosen hobbies through
 * different interests (e.g. Puzzelen + Honden for puzzles and animals) gets a small bonus:
 * extra points, not a guaranteed place.
 */
export function hobbyScore(gift: Gift, about: AboutRecipient): number {
  const base = labelOverlap(gift, hobbyLabels(about));
  if (base === 0) return 0;
  const interests = Object.keys(gift.productLabelWeights ?? {});
  const hobbiesTouched = about.hobbyIds.filter((id) => interests.some((l) => (hobbyById[id]?.productLabels ?? {})[l]));
  const interestsMatched = interests.filter((l) => about.hobbyIds.some((id) => (hobbyById[id]?.productLabels ?? {})[l]));
  const extra = interestsMatched.length >= 2 ? Math.min(hobbiesTouched.length, interestsMatched.length) - 1 : 0;
  return base * (1 + COMBO_BONUS * extra);
}

const categoryOf = (g: Gift) => g.primaryGiftCategory ?? Object.keys(g.productLabelWeights ?? {})[0] ?? 'Overig';

/**
 * Plain code, no AI: from ~2,400 gifts to at most 250 that fit age and budget.
 * Gifts that match a chosen hobby come first; the rest is mixed across categories,
 * so the model always sees a varied list (also when no hobby was chosen).
 * Deterministic: the same form always gives the same list.
 */
export function prefilter(catalog: Gift[], about: AboutRecipient, limit = PREFILTER_LIMIT): { gift: Gift; score: number }[] {
  let eligible = catalog.filter((g) => fitsAgeAndBudget(g, about));
  // Very small pool (e.g. low budget + young age): drop the lower price bound only.
  if (eligible.length < N_CANDIDATES && about.budgetMax !== null) {
    const max = priceWindow(about.budgetMax)!.max;
    eligible = catalog.filter((g) => fitsAgeAndBudget(g, { ...about, budgetMax: null }) && g.price <= max);
  }

  const scored = eligible.map((gift) => ({ gift, score: hobbyScore(gift, about) }));
  const byIdThenPrice = (a: { gift: Gift }, b: { gift: Gift }) => a.gift.price - b.gift.price || a.gift.id.localeCompare(b.gift.id);

  const matching = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || byIdThenPrice(a, b));
  const picked = matching.slice(0, Math.min(matching.length, Math.round(limit * 0.6)));

  // Round-robin over categories for the remaining places.
  const pickedIds = new Set(picked.map((s) => s.gift.id));
  const groups = new Map<string, { gift: Gift; score: number }[]>();
  for (const s of scored) {
    if (pickedIds.has(s.gift.id)) continue;
    const key = categoryOf(s.gift);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const queues = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, items]) => items.sort((a, b) => b.score - a.score || byIdThenPrice(a, b)));
  while (picked.length < limit && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) picked.push(next);
      if (picked.length >= limit) break;
    }
  }
  return picked;
}

/** Our own estimate of what a gift is about, e.g. "Puzzelen 60%, Honden 40%". */
export function interestsText(gift: Gift): string {
  const entries = Object.entries(gift.productLabelWeights ?? {}).sort(([, a], [, b]) => b - a);
  const total = entries.reduce((t, [, w]) => t + w, 0);
  return total ? entries.map(([label, w]) => `${label} ${Math.round((100 * w) / total)}%`).join(', ') : 'onbekend';
}

/** Header that goes with asLine, used in every prompt. */
export const LINE_FORMAT = 'id | titel | prijs | categorie | interesses | omschrijving';

/** One compact line per gift for the prompt (~40 tokens). */
export function asLine(gift: Gift): string {
  const desc = gift.description.replace(/\s+/g, ' ').slice(0, 160);
  return `${gift.id} | ${gift.name} | €${Math.round(gift.price)} | ${categoryOf(gift)} | ${interestsText(gift)} | ${desc}`;
}
