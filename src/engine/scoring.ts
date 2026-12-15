import { config } from '../config';
import type { AboutRecipient, Answers, Gift, ProductLabelWeights, Question, Reason, ScoredGift } from '../types';
import { giftFits } from './about';
import { allPicks, buildProfile, productLabelProfile, usesProductLabels } from './profile';
import { cosine, dot, normalize, sum, toVector } from './vector';

export function rankGifts(gifts: Gift[], questions: Question[], answers: Answers, about?: AboutRecipient | null): ScoredGift[] {
  const eligible = gifts.filter((gift) => giftFits(gift, about));
  const picks = allPicks(questions, answers, about);
  const scored = usesProductLabels(gifts)
    ? scoreProductLabels(eligible, picks)
    : scoreLegacyGifts(eligible, questions, answers, about, picks);
  return scored.sort((a, b) => b.score - a.score || a.gift.price - b.gift.price || a.gift.name.localeCompare(b.gift.name));
}

/** The score is the weighted support for the gift's exact labels, relative to the strongest preference. */
function scoreProductLabels(gifts: Gift[], picks: ReturnType<typeof allPicks>): ScoredGift[] {
  const profile = productLabelProfile(picks);
  const strongest = Math.max(0, ...Object.values(profile));
  if (strongest === 0) return [];

  return gifts.flatMap((gift) => {
    const labels = gift.productLabelWeights;
    if (!labels) return [];
    const score = Math.min(1, labelOverlap(labels, profile) / strongest);
    if (score <= 0) return [];
    return [scoredGift(gift, score, picks, (option) => labelOverlap(labels, option.productLabels ?? {}))];
  });
}

function labelOverlap(giftLabels: ProductLabelWeights, preferences: ProductLabelWeights): number {
  return Object.entries(giftLabels).reduce((total, [label, weight]) => {
    const support = Object.prototype.hasOwnProperty.call(preferences, label) ? preferences[label] : 0;
    return total + weight * support;
  }, 0);
}

/** For older catalogs that only provide the original six interest weights. */
function scoreLegacyGifts(
  gifts: Gift[], questions: Question[], answers: Answers, about: AboutRecipient | null | undefined,
  picks: ReturnType<typeof allPicks>,
): ScoredGift[] {
  const profile = buildProfile(questions, answers, about);
  if (sum(profile) === 0) return [];

  return gifts.map((gift) => {
    const giftVector = normalize(toVector(gift.categories));
    return scoredGift(gift, cosine(profile, giftVector), picks, (option) => dot(toVector(option.effects), giftVector));
  });
}

function scoredGift(
  gift: Gift, score: number, picks: ReturnType<typeof allPicks>,
  contributionOf: (option: Question['options'][number]) => number,
): ScoredGift {
  const reasons: Reason[] = picks.map(({ question, option }) => ({
    questionId: question.id,
    optionLabel: option.label,
    contribution: contributionOf(option),
  }))
    .filter((reason) => reason.contribution > 0)
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, config.maxReasons);

  return { gift, score, matchPercent: Math.round(score * 100), reasons };
}
