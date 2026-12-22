import { isCategoryId } from '../../data/categories.js';
import type { CategoryWeights, Gift } from '../../types';

export interface GiftValidationResult {
  gifts: Gift[];
  errors: string[];
}

/**
 * Check raw (untrusted) gift data, e.g. from an uploaded database export.
 * Invalid entries are skipped and reported; valid ones get their category
 * weights normalised to sum to 1.
 */
export function parseGifts(raw: unknown): GiftValidationResult {
  if (!Array.isArray(raw)) return { gifts: [], errors: ['Gift data must be an array.'] };

  const gifts: Gift[] = [];
  const errors: string[] = [];
  const seenIds = new Set<string>();

  raw.forEach((item, index) => {
    const where = `Gift #${index}`;
    if (typeof item !== 'object' || item === null) {
      errors.push(`${where}: not an object.`);
      return;
    }
    const g = item as Record<string, unknown>;
    const problems: string[] = [];

    if (typeof g.id !== 'string' || !g.id) problems.push('missing "id"');
    else if (seenIds.has(g.id)) problems.push(`duplicate id "${g.id}"`);
    if (typeof g.name !== 'string' || !g.name) problems.push('missing "name"');
    if (typeof g.price !== 'number' || g.price < 0) problems.push('"price" must be a number ≥ 0');
    if (typeof g.description !== 'string') problems.push('missing "description"');
    for (const key of ['ageMin', 'ageMax'] as const) {
      if (g[key] !== undefined && (typeof g[key] !== 'number' || (g[key] as number) < 0)) problems.push(`"${key}" must be a number ≥ 0`);
    }

    const productLabelWeights = readProductLabelWeights(g.productLabelWeights);
    if (g.productLabelWeights !== undefined && !productLabelWeights) {
      problems.push('"productLabelWeights" must have between 1 and 5 named labels with positive weights');
    }

    // Older catalogs can still supply the six original interest weights.
    const categories: CategoryWeights = {};
    let total = 0;
    if (g.categories !== undefined || g.productLabelWeights === undefined) {
      if (typeof g.categories !== 'object' || g.categories === null || Array.isArray(g.categories)) {
        problems.push('missing "categories"');
      } else {
        for (const [key, value] of Object.entries(g.categories)) {
          if (!isCategoryId(key)) problems.push(`unknown category "${key}"`);
          else if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            problems.push(`category "${key}" must be a finite number ≥ 0`);
          } else {
            categories[key] = value;
            total += value;
          }
        }
        if (!Number.isFinite(total) || total <= 0) problems.push('needs a positive finite sum of category weights');
      }
    }

    if (problems.length) {
      errors.push(`${where}${typeof g.id === 'string' ? ` (${g.id})` : ''}: ${problems.join(', ')}.`);
      return;
    }

    for (const key of Object.keys(categories) as (keyof CategoryWeights)[]) {
      categories[key] = (categories[key] ?? 0) / total;
    }

    const giftCategories = productLabelWeights
      ? Object.keys(productLabelWeights)
      : Array.isArray(g.giftCategories)
        ? g.giftCategories.filter((category): category is string => typeof category === 'string' && category.length > 0)
        : undefined;
    // The shop category is separate from the interests in productLabelWeights.
    const primaryGiftCategory = typeof g.primaryGiftCategory === 'string' && g.primaryGiftCategory.trim()
      ? g.primaryGiftCategory
      : giftCategories?.[0];

    seenIds.add(g.id as string);
    gifts.push({
      id: g.id as string,
      name: g.name as string,
      price: g.price as number,
      description: g.description as string,
      emoji: typeof g.emoji === 'string' ? g.emoji : undefined,
      imageUrl: typeof g.imageUrl === 'string' ? g.imageUrl : undefined,
      categories,
      productLabelWeights,
      primaryGiftCategory,
      giftCategories,
      ageMin: typeof g.ageMin === 'number' ? g.ageMin : undefined,
      ageMax: typeof g.ageMax === 'number' ? g.ageMax : undefined,
    });
  });

  return { gifts, errors };
}


function readProductLabelWeights(raw: unknown) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return;
  const entries = Object.entries(raw);
  if (entries.length < 1 || entries.length > 5) return;
  if (!entries.every(([label, weight]) => label.trim() && typeof weight === 'number' && Number.isFinite(weight) && weight > 0)) return;
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (!Number.isFinite(total)) return;
  return Object.fromEntries(entries.sort(([, a], [, b]) => b - a).map(([label, weight]) => [label, weight / total]));
}
