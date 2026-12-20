import { describe, expect, it } from 'vitest';
import { config } from '../config';
import rawGifts from '../data/gifts.json';
import rawShopifyGifts from '../data/shopify-gifts-all.json';
import { questions } from '../data/questions';
import { parseGifts } from '../services/gifts/validateGift';
import type { AboutRecipient, Answers, Gift } from '../types';
import { giftFits, hobbyPicks, productPreferenceFitsAge } from './about';
import { rankGifts } from './scoring';
import { allPicks, productLabelProfile } from './profile';
import { sum, toVector } from './vector';

const gift = (over: Partial<Gift>): Gift => ({ id: 'g', name: 'G', price: 20, description: '', categories: { active: 1 }, ...over });
const about = (over: Partial<AboutRecipient> = {}): AboutRecipient => ({ ageGroupId: '6-9', budgetMax: null, hobbyIds: [], ...over });

describe('giftFits', () => {
  it('leaves out gifts outside the age group', () => {
    expect(giftFits(gift({ ageMin: 10 }), about({ ageGroupId: '6-9' }))).toBe(false);
    expect(giftFits(gift({ ageMax: 5 }), about({ ageGroupId: '6-9' }))).toBe(false);
    expect(giftFits(gift({ ageMin: 8, ageMax: 14 }), about({ ageGroupId: '6-9' }))).toBe(true);
    expect(giftFits(gift({}), about({ ageGroupId: '65+' }))).toBe(true);
  });

  it('includes both budget boundaries and excludes prices outside the default range', () => {
    const budget = about({ budgetMax: 50 });
    expect(giftFits(gift({ price: 34.99 }), budget)).toBe(false);
    expect(giftFits(gift({ price: 35 }), budget)).toBe(true);
    expect(giftFits(gift({ price: 52.50 }), budget)).toBe(true);
    expect(giftFits(gift({ price: 52.51 }), budget)).toBe(false);
  });

  it('rounds both boundaries inward to a cent', () => {
    const budget = about({ budgetMax: 19.99 });
    expect(giftFits(gift({ price: 13.99 }), budget)).toBe(false);
    expect(giftFits(gift({ price: 14 }), budget)).toBe(true);
    expect(giftFits(gift({ price: 20.98 }), budget)).toBe(true);
    expect(giftFits(gift({ price: 20.99 }), budget)).toBe(false);
  });

  it('disables both price boundaries when no budget is selected', () => {
    const budget = about({ budgetMax: null });
    expect(giftFits(gift({ price: 1 }), budget)).toBe(true);
    expect(giftFits(gift({ price: 999 }), budget)).toBe(true);
  });
});

describe('hobbyPicks', () => {
  it('always weighs the same in total, however many hobbies are chosen', () => {
    const total = (ids: string[]) => hobbyPicks(about({ hobbyIds: ids })).reduce((acc, p) => acc + sum(toVector(p.option.effects)), 0);
    expect(total(['reading'])).toBeCloseTo(config.hobbyWeight);
    expect(total(['reading', 'sport', 'music', 'gaming'])).toBeCloseTo(config.hobbyWeight);
    expect(total([])).toBe(0);
  });
});

describe('rankGifts with info about the recipient', () => {
  const { gifts } = parseGifts(rawGifts);

  it('uses hobbies before any answer and only offers gifts with a product-label match', () => {
    const ranked = rankGifts(gifts, questions, {}, about({ hobbyIds: ['reading'] }));
    expect(ranked.map(({ gift }) => gift.id)).toEqual(['book-box', 'animal-encyclopedia']);
    expect(ranked[0].reasons[0].optionLabel).toBe('Lezen');
  });

  it('ranks a repeated outdoor preference above an earlier reading hobby', () => {
    const allOutdoors: Answers = { 'q-free-time': 'outside', 'q-hobby': 'team-sport', 'q-holiday': 'adventure' };
    const ranked = rankGifts(gifts, questions, allOutdoors, about({ hobbyIds: ['reading', 'outdoors'] }));
    expect(ranked[0].gift.id).toBe('camping-set');
  });
});


describe('age-aware product preferences', () => {
  const adult = about({ ageGroupId: '25-39', hobbyIds: ['reading', 'music'] });
  const youngChild = about({ ageGroupId: '0-5', hobbyIds: ['reading', 'music'] });
  const { gifts } = parseGifts(rawShopifyGifts);

  it('uses the same age-aware preferences for both hobby and quiz choices', () => {
    const answers = { 'q-evening': 'book', 'q-hobby': 'instrument' };
    const adultProfile = productLabelProfile(allPicks(questions, answers, adult));
    const childProfile = productLabelProfile(allPicks(questions, answers, youngChild));
    expect(adultProfile.Lezen).toBeGreaterThan(0);
    expect(adultProfile['Instrument spelen']).toBeGreaterThan(0);
    expect(childProfile).toEqual(adultProfile);
    expect(productPreferenceFitsAge('Baby & peuter', '0-5')).toBe(true);
    expect(productPreferenceFitsAge('Baby & peuter', '25-39')).toBe(false);
  });

  it('keeps every children’s book and musical toy away from adults, now that they share interests with adult gifts', () => {
    const childish = gifts.filter((gift) => ['Kinderboeken', 'Muzikaal speelgoed'].includes(gift.primaryGiftCategory ?? ''));
    expect(childish.length).toBeGreaterThan(10);
    for (const match of childish) expect(giftFits(match, adult), match.id).toBe(false);
  });

  it('rejects the board book and confirmed children’s toys for an adult without a budget limit', () => {
    for (const id of ['shopify_02639', 'shopify_00217', 'shopify_00635', 'shopify_00304', 'shopify_01668']) {
      const match = gifts.find((gift) => gift.id === id);
      expect(match).toBeDefined();
      expect(giftFits(match!, adult)).toBe(false);
      expect(giftFits(match!, youngChild)).toBe(true);
    }
    const books = rankGifts(gifts, questions, { 'q-evening': 'book' }, { ...adult, hobbyIds: ['reading'] });
    expect(books.some(({ gift }) => gift.id === 'shopify_02639')).toBe(false);
  });

  it('keeps educational products without an explicitly young audience available to adults', () => {
    const robot = gifts.find((gift) => gift.id === 'shopify_01500');
    expect(robot?.primaryGiftCategory).toBe('Educatief speelgoed');
    expect(giftFits(robot!, adult)).toBe(true);
  });

  it('keeps products available to adults when the supplier also describes use by kids', () => {
    for (const id of ['shopify_01269', 'shopify_01754']) {
      const match = gifts.find((gift) => gift.id === id);
      expect(match).toBeDefined();
      expect(giftFits(match!, adult)).toBe(true);
    }
  });
});
