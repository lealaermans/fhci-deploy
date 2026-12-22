import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { categoryById, isCategoryId } from '../src/data/categories.js';
import { parseGifts } from '../src/services/gifts/validateGift.js';
import type { Gift } from '../src/types';
import type { ServerSettings } from './config.js';

const FILES: Record<ServerSettings['catalog'], string> = {
  'shopify-all': 'shopify-gifts-all.json',
  shopify: 'shopify-gifts.json',
  sample: 'gifts.json',
};

const cache = new Map<string, { gifts: Gift[]; byId: Map<string, Gift> }>();

/** Gifts with normalised product labels (weights sum to 1). Loaded once per server instance. */
export function loadCatalog(which: ServerSettings['catalog']) {
  const hit = cache.get(which);
  if (hit) return hit;

  const raw = JSON.parse(readFileSync(locate(FILES[which]), 'utf8')) as unknown;
  const { gifts, errors } = parseGifts(raw);
  if (errors.length) console.warn(`[catalog] ${errors.length} invalid gifts skipped`);

  // The small sample catalog only has the six old categories: use their labels as product labels.
  const withLabels = gifts.map((gift) =>
    gift.productLabelWeights
      ? gift
      : {
          ...gift,
          productLabelWeights: Object.fromEntries(
            Object.entries(gift.categories).filter(([id]) => isCategoryId(id)).map(([id, w]) => [categoryById[id as keyof typeof categoryById].label, w ?? 0]),
          ),
          primaryGiftCategory: gift.primaryGiftCategory,
        },
  );

  const entry = { gifts: withLabels, byId: new Map(withLabels.map((g) => [g.id, g])) };
  cache.set(which, entry);
  return entry;
}

/** Works from the source tree (Vite dev server, tests) and from the Vercel function bundle. */
function locate(file: string): string {
  const candidates = [
    fileURLToPath(new URL(`../src/data/${file}`, import.meta.url)),
    join(process.cwd(), 'src', 'data', file),
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`Catalog file not found: ${file}`);
  return found;
}
