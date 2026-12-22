import { describe, expect, it } from 'vitest';
import rawGifts from '../../data/gifts.json';
import { interestColors } from '../../data/interestColors';
import interests from '../../data/interests.json';
import { productPreferences } from '../../data/productPreferences';
import rawAllShopifyGifts from '../../data/shopify-gifts-all.json';
import rawShopifyGifts from '../../data/shopify-gifts.json';
import { questions } from '../../data/questions';
import { isCategoryId } from '../../data/categories';
import { parseGifts } from './validateGift';

describe('gift data (src/data/gifts.json)', () => {
  it('contains only valid gifts', () => {
    const { gifts, errors } = parseGifts(rawGifts);
    expect(errors).toEqual([]);
    expect(gifts.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Shopify gift data', () => {
  it('uses complete descriptions without ellipses', () => {
    for (const { id, description } of rawShopifyGifts) {
      expect(description, id).toMatch(/[.!?]$/);
      expect(description, id).not.toMatch(/…|\.{3}/);
    }
  });

  it('loads the primary category and normalises each product’s detailed weights', () => {
    const { gifts, errors } = parseGifts(rawShopifyGifts);
    expect(errors).toEqual([]);
    expect(gifts).toHaveLength(rawShopifyGifts.length);
    for (const [index, gift] of gifts.entries()) {
      const raw = rawShopifyGifts[index];
      expect(gift.id).toBe(raw.id);
      expect(gift.primaryGiftCategory).toBe(raw.primaryGiftCategory);
      expect(gift.productLabelWeights).toEqual(Object.fromEntries(
        Object.entries(raw.productLabelWeights).map(([label, percent]) => [label, percent / 100]),
      ));
      expect(gift.categories).toEqual({});
    }
  });

  it('shows only interests from the agreed list, at most three per gift, adding up to 100%', () => {
    for (const { id, productLabelWeights } of [...rawAllShopifyGifts, ...rawShopifyGifts, ...rawGifts]) {
      const weights = Object.entries(productLabelWeights as Record<string, number>);
      expect(weights.length, id).toBeGreaterThanOrEqual(1);
      expect(weights.length, id).toBeLessThanOrEqual(3);
      expect(weights.reduce((sum, [, percent]) => sum + percent, 0), id).toBe(100);
      for (const [name] of weights) expect(interests, id).toContain(name);
    }
  });

  it('links choices only to interests that exist, and never to “Overig”', () => {
    for (const [choice, labels] of Object.entries(productPreferences)) {
      for (const name of Object.keys(labels)) {
        expect(interests, choice).toContain(name);
        expect(name, choice).not.toBe('Overig');
      }
    }
  });

  it('gives every interest its own fixed colour', () => {
    expect(Object.keys(interestColors).sort()).toEqual([...interests].sort());
    expect(new Set(Object.values(interestColors)).size).toBe(interests.length);
  });

  it('keeps a shop category that is not one of the interests', () => {
    const { gifts } = parseGifts([{ id: 'a', name: 'Pan', price: 5, description: '', productLabelWeights: { Koken: 100 }, primaryGiftCategory: 'Koken & keukengerei' }]);
    expect(gifts[0].primaryGiftCategory).toBe('Koken & keukengerei');
  });

  it('accepts five weighted labels and rejects a sixth', () => {
    const raw = { id: 'five', name: 'Cadeau', price: 5, description: '' };
    const five = { A: 50, B: 20, C: 15, D: 10, E: 5 };
    const { gifts, errors } = parseGifts([
      { ...raw, productLabelWeights: five },
      { ...raw, id: 'six', productLabelWeights: { ...five, F: 10 } },
    ]);
    expect(gifts.map((gift) => gift.id)).toEqual(['five']);
    expect(errors).toHaveLength(1);
  });
});

describe('question data', () => {
  it('has unique ids and only known categories', () => {
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of questions) for (const o of q.options) for (const key of Object.keys(o.effects)) expect(isCategoryId(key)).toBe(true);
  });
});

describe('parseGifts', () => {
  it('rejects bad entries and normalises categories', () => {
    const { gifts, errors } = parseGifts([
      { id: 'a', name: 'A', price: 5, description: '', categories: { active: 2, cozy: 2 } },
      { id: 'b', name: 'B', price: -1, description: '', categories: { active: 1 } },
      { id: 'c', name: 'C', price: 5, description: '', categories: { unicorns: 1 } },
      { id: 'a', name: 'A again', price: 5, description: '', categories: { active: 1 } },
    ]);
    expect(gifts).toHaveLength(1);
    expect(gifts[0].categories).toEqual({ active: 0.5, cozy: 0.5 });
    expect(errors).toHaveLength(3);
  });
});
