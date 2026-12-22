import { describe, expect, it } from 'vitest';
import type { Gift, Question } from '../types';
import { rankGifts } from './scoring';
import { questions as quizQuestions } from '../data/questions';
import rawShopifyGifts from '../data/shopify-gifts.json';
import { parseGifts } from '../services/gifts/validateGift';
import { withMovement } from './ranking';

const questions: Question[] = [
  {
    id: 'q1',
    prompt: '',
    options: [
      { id: 'out', label: 'Playing outside', info: '', effects: { active: 3 } },
      { id: 'in', label: 'Cozy indoors', info: '', effects: { cozy: 3 } },
    ],
  },
  {
    id: 'q2',
    prompt: '',
    options: [
      { id: 'make', label: 'Making', info: '', effects: { creative: 3 } },
      { id: 'game', label: 'Gaming', info: '', effects: { tech: 3 } },
    ],
  },
];

const gifts: Gift[] = [
  { id: 'ball', name: 'Ball', price: 10, description: '', categories: { active: 1 } },
  { id: 'blanket', name: 'Blanket', price: 10, description: '', categories: { cozy: 1 } },
  { id: 'paint', name: 'Paint', price: 10, description: '', categories: { creative: 1 } },
  { id: 'kite', name: 'Kite', price: 10, description: '', categories: { active: 0.5, creative: 0.5 } },
];

describe('rankGifts', () => {
  it('returns nothing before any answer', () => {
    expect(rankGifts(gifts, questions, {})).toEqual([]);
  });

  it('ranks gifts matching the answers first, with a 100% match', () => {
    const ranked = rankGifts(gifts, questions, { q1: 'out' });
    expect(ranked[0].gift.id).toBe('ball');
    expect(ranked[0].matchPercent).toBe(100);
  });

  it('explains recommendations with the answers that caused them', () => {
    const ranked = rankGifts(gifts, questions, { q1: 'out', q2: 'make' });
    expect(ranked[0].gift.id).toBe('kite');
    expect(ranked[0].reasons.map((r) => r.optionLabel)).toEqual(
      expect.arrayContaining(['Playing outside', 'Making']),
    );
  });
});

describe('withMovement', () => {
  it('marks gifts as up / new compared to the previous ranking', () => {
    const before = rankGifts(gifts, questions, { q1: 'out' }); // ball, kite, ...
    const after = rankGifts(gifts, questions, { q1: 'out', q2: 'make' }); // kite, ...
    const top = withMovement(after, before, 2);
    expect(top[0]).toMatchObject({ gift: expect.objectContaining({ id: 'kite' }), movement: 'up' });
  });

  it('marks everything as new after the first answer', () => {
    const top = withMovement(rankGifts(gifts, questions, { q1: 'in' }), [], 3);
    expect(top.every((t) => t.movement === 'new')).toBe(true);
  });
});

describe('ranking by product labels', () => {
  const mainInterest = (gift: Gift) => Object.keys(gift.productLabelWeights ?? {})[0];
  const outdoor = ['Kamperen', 'Wandelen', 'Fietsen', 'Buiten spelen', 'Vogels & natuur kijken'];
  const shopify = parseGifts(rawShopifyGifts).gifts;
  const adult = { ageGroupId: '25-39', budgetMax: null, hobbyIds: [] };

  it('proposes relevant outdoor products and omits indoor fitness, dart accessories and snacks', () => {
    const ranked = rankGifts(shopify, quizQuestions, { 'q-free-time': 'outside' }, adult);
    expect(ranked.length).toBeGreaterThanOrEqual(3);
    for (const { gift } of ranked.slice(0, 3)) expect(outdoor).toContain(mainInterest(gift));
    expect(ranked.every(({ gift }) => !['Krachttraining & fitness', 'Darts, biljart & bowling', 'Snoepen & lekkere drankjes'].includes(mainInterest(gift))))
      .toBe(true);
  });

  it('keeps outdoor gifts in the final top three for an outdoor-oriented full quiz', () => {
    const answers = {
      'q-free-time': 'outside', 'q-make-or-play': 'making', 'q-evening': 'book',
      'q-holiday': 'adventure', 'q-school': 'art', 'q-games': 'board',
      'q-party': 'dancing', 'q-curious': 'facts', 'q-hobby': 'team-sport', 'q-gift-style': 'useful',
    };
    const ranked = rankGifts(shopify, quizQuestions, answers, { ...adult, hobbyIds: ['outdoors'] });
    expect(ranked.slice(0, 3)).toHaveLength(3);
    expect(ranked.some(({ gift }) => ['shopify_01103', 'shopify_01223'].includes(gift.id))).toBe(false);
    for (const { gift } of ranked.slice(0, 3)) {
      expect(outdoor).toContain(mainInterest(gift));
    }
  });

  it('does not infer a taste for darts or snacks from board games', () => {
    const games = rankGifts(shopify, quizQuestions, { 'q-games': 'board' }, adult);
    expect(games.length).toBeGreaterThan(0);
    for (const { gift } of games) {
      expect(gift.productLabelWeights).not.toHaveProperty('Darts, biljart & bowling');
      expect(gift.productLabelWeights).not.toHaveProperty('Snoepen & lekkere drankjes');
    }
  });

  it('uses the weight of an overlapping label and still filters budget and age', () => {
    const cookware = rankGifts(shopify, quizQuestions, {}, { ...adult, hobbyIds: ['baking'] });
    const campingKit = cookware.find(({ gift }) => gift.id === 'shopify_00247');
    expect(campingKit?.score).toBeCloseTo(0.3);
    expect(rankGifts(shopify, quizQuestions, {}, { ...adult, budgetMax: 25, hobbyIds: ['baking'] })
      .some(({ gift }) => gift.id === 'shopify_00247')).toBe(false);

    const cookGift: Gift = {
      id: 'adult-only', price: 10, name: 'Keukenmes', description: '', ageMin: 18,
      categories: {}, productLabelWeights: { Koken: 1 },
    };
    expect(rankGifts([cookGift], quizQuestions, {}, { ...adult, ageGroupId: '6-9', hobbyIds: ['baking'] }))
      .toEqual([]);
  });

  it('excludes otherwise relevant gifts that are too cheap while respecting the 5% margin above budget', () => {
    const answers = { 'q-free-time': 'outside' };
    const ranked = rankGifts(shopify, quizQuestions, answers, { ...adult, budgetMax: 50 });
    expect(ranked.some(({ gift }) => gift.id === 'shopify_00247')).toBe(true);
    expect(ranked.some(({ gift }) => gift.id === 'shopify_00402')).toBe(false);
    expect(ranked.every(({ gift }) => gift.price >= 35 && gift.price <= 52.5)).toBe(true);
  });

  it('returns no substitutes when the catalog has no matched products', () => {
    expect(rankGifts(shopify, quizQuestions, { 'q-games': 'video' }, adult)).toEqual([]);
  });
});
