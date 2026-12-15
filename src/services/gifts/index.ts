import { ApiGiftRepository } from './ApiGiftRepository';
import type { GiftRepository } from './GiftRepository';
import { LocalGiftRepository } from './LocalGiftRepository';

const apiUrl = import.meta.env.VITE_GIFTS_API_URL as string | undefined;

/** The single place that decides where gifts come from. */
function createGiftRepository(): GiftRepository {
  switch (import.meta.env.MODE) {
    case 'shopify-all':
      return new LocalGiftRepository(() => import('../../data/shopify-gifts-all.json').then((module) => module.default));
    case 'shopify':
      return new LocalGiftRepository(() => import('../../data/shopify-gifts.json').then((module) => module.default));
    default:
      return apiUrl ? new ApiGiftRepository(apiUrl) : new LocalGiftRepository();
  }
}

export const giftRepository = createGiftRepository();

export type { GiftRepository } from './GiftRepository';
export { parseGifts } from './validateGift';
