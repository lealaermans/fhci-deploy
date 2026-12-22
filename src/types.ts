/**
 * Central domain types. Everything else (engine, UI, data loading) builds on these.
 */

/** Interest categories. A gift is a mix of these, and the recipient profile is built from them. */
export type CategoryId = 'active' | 'creative' | 'tech' | 'reading' | 'music' | 'cozy';

export interface Category {
  id: CategoryId;
  label: string;
  /** Colour used in the category bars, donut chart and legends. */
  color: string;
}

/** A (partial) weight per category. Only the categories that matter need to be listed. */
export type CategoryWeights = Partial<Record<CategoryId, number>>;

/** Same, but with every category filled in (used after computation). */
export type CategoryVector = Record<CategoryId, number>;

/** Detailed catalog labels with relative weights. */
export type ProductLabelWeights = Record<string, number>;

export interface QuestionOption {
  id: string;
  /** Short label on the card, also used in explanations ("Because you chose …"). */
  label: string;
  emoji?: string;
  /** Optional picture for the big this/that card (falls back to emoji). */
  imageUrl?: string;
  /** Extra info shown on the back of the flip card. */
  info: string;
  /** How picking this option pushes the recipient profile towards categories. */
  effects: CategoryWeights;
  productLabels?: ProductLabelWeights;
}

/** A "this or that" question: always exactly two options. */
export interface Question {
  id: string;
  /** Use {name} as a placeholder for the recipient's name. */
  prompt: string;
  options: [QuestionOption, QuestionOption];
}

/** questionId -> chosen optionId */
export type Answers = Record<string, string>;

export interface Gift {
  id: string;
  name: string;
  /** Price in euro. */
  price: number;
  description: string;
  emoji?: string;
  imageUrl?: string;
  /** What the gift is made of, per category. Normalised to sum to 1 when loaded. */
  categories: CategoryWeights;
  /** Detailed catalog labels, separate from the six quiz interests. */
  productLabelWeights?: ProductLabelWeights;
  primaryGiftCategory?: string;
  giftCategories?: string[];
  /** Suitable ages (inclusive). Missing = no limit on that side. */
  ageMin?: number;
  ageMax?: number;
}

/** One answer that pushed a gift up, used to explain the recommendation. */
export interface Reason {
  questionId: string;
  optionLabel: string;
  /** How much this answer contributed (relative, only for sorting). */
  contribution: number;
}

export interface ScoredGift {
  gift: Gift;
  /** 0..1 similarity between recipient profile and gift. */
  score: number;
  /** score as a rounded percentage, shown as "92% match". */
  matchPercent: number;
  /** The answers that contributed most, strongest first. */
  reasons: Reason[];
  /** Explanation written by the language model (name already filled in). */
  explanation?: string;
}

export type Movement = 'new' | 'up' | 'down' | 'same';

/** A gift in the top N, with info about how it moved after the last answer. */
export interface RankedGift extends ScoredGift {
  /** 1-based rank. */
  rank: number;
  /** 1-based rank before the last answer, or null if it wasn't ranked yet. */
  previousRank: number | null;
  movement: Movement;
  /** Change in match percentage since the last answer. */
  matchDelta: number;
}

/** General info about the recipient, asked once before the this/that questions. */
export interface AboutRecipient {
  ageGroupId: string;
  /** Chosen budget in euros, before applying the price margins. Null means no limit. */
  budgetMax: number | null;
  hobbyIds: string[];
}

export interface AgeGroup { id: string; label: string; min: number; max: number }
export interface Hobby {
  id: string;
  label: string;
  emoji: string;
  effects: CategoryWeights;
  productLabels?: ProductLabelWeights;
}

/** The two study conditions. */
export type QuizMode = 'live' | 'static';
