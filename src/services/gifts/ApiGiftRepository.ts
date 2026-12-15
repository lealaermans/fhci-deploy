import type { Gift } from '../../types';
import type { GiftRepository } from './GiftRepository';
import { parseGifts } from './validateGift';

/**
 * Loads gifts from an HTTP endpoint that returns a JSON array of gifts
 * (same shape as src/data/gifts.json). Use this once the database is live.
 */
export class ApiGiftRepository implements GiftRepository {
  constructor(private readonly url: string) {}

  async getAll(): Promise<Gift[]> {
    const response = await fetch(this.url);
    if (!response.ok) throw new Error(`Gift API responded with ${response.status}`);
    const { gifts, errors } = parseGifts(await response.json());
    if (errors.length) console.warn('[gifts] Skipped invalid gifts:', errors);
    return gifts;
  }
}
