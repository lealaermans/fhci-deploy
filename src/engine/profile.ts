import type { AboutRecipient, Answers, CategoryVector, Gift, ProductLabelWeights, Question, QuestionOption } from '../types';
import { hobbyPicks, productPreferenceFitsAge } from './about';
import { emptyVector, normalize, toVector } from './vector';
import { categoryIds } from '../data/categories';

/** The options the user picked, in question order. */
export function selectedOptions(
  questions: Question[],
  answers: Answers,
): { question: Question; option: QuestionOption }[] {
  return questions.flatMap((question) => {
    const option = question.options.find((o) => o.id === answers[question.id]);
    return option ? [{ question, option }] : [];
  });
}

/** Everything that shapes the profile: chosen hobbies first, then the answers. */
export function allPicks(questions: Question[], answers: Answers, about?: AboutRecipient | null) {
  const picks = [...hobbyPicks(about), ...selectedOptions(questions, answers)];
  if (!about) return picks;

  return picks.map((pick) => {
    const { option } = pick;
    if (!option.productLabels) return pick;
    const productLabels = Object.fromEntries(
      Object.entries(option.productLabels).filter(([label]) => productPreferenceFitsAge(label, about.ageGroupId)),
    );
    return { ...pick, option: { ...option, productLabels } };
  });
}

/** Recipient profile: sum of the hobby and answer effects (not normalised). */
export function buildProfile(questions: Question[], answers: Answers, about?: AboutRecipient | null): CategoryVector {
  const profile = emptyVector();
  for (const { option } of allPicks(questions, answers, about)) {
    const effects = toVector(option.effects);
    for (const id of categoryIds) profile[id] += effects[id];
  }
  return profile;
}

/** Profile as shares that sum to 1, used for the donut chart. */
export function profileShares(questions: Question[], answers: Answers, about?: AboutRecipient | null): CategoryVector {
  return normalize(buildProfile(questions, answers, about));
}


export function usesProductLabels(gifts: Gift[]): boolean {
  return gifts.some((gift) => gift.productLabelWeights !== undefined);
}

export function productLabelProfile(picks: ReturnType<typeof allPicks>): ProductLabelWeights {
  const support = new Map<string, number>();
  for (const { option } of picks) {
    for (const [label, weight] of Object.entries(option.productLabels ?? {})) {
      support.set(label, (support.get(label) ?? 0) + weight);
    }
  }
  return Object.fromEntries(support);
}
