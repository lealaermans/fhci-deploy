import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('Shopify test catalogs', () => {
  it('keeps the existing catalog and adds more eligible gifts in the expanded mode', async () => {
    vi.stubEnv('MODE', 'shopify');
    const small = await (await import('./index')).giftRepository.getAll();

    vi.resetModules();
    vi.stubEnv('MODE', 'shopify-all');
    const expanded = await (await import('./index')).giftRepository.getAll();

    const indexed = new Map(expanded.map((gift) => [gift.id, gift]));
    expect(small.length).toBeGreaterThan(0);
    expect(expanded.length).toBeGreaterThan(small.length);
    for (const gift of small) expect(indexed.get(gift.id)).toEqual(gift);
    expect(expanded.some((gift) => gift.primaryGiftCategory === 'Verrekijkers & natuurobservatie')).toBe(true);
    expect(indexed.get('shopify_02414')?.name).toBe('X3 Sports draadloze sportkoptelefoon met beengeleiding');
    expect(indexed.get('shopify_02414')?.description).toContain('draadloze sportkoptelefoon');
    expect(indexed.get('shopify_00017')?.description).toContain('balansbal');
    for (const gift of expanded) {
      expect(gift.description, gift.id).toMatch(/[.!?]$/);
      expect(gift.description, gift.id).not.toMatch(
        /…|\.{3}|^Dit cadeau hoort bij de categorie|geen productomschrijving|geen Nederlandstalige productomschrijving/i,
      );
      expect(gift.name, gift.id).not.toMatch(/[⁇�]|…|\.{3}/);
    }
  });
});
