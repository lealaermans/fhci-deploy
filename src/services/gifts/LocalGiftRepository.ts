import rawGifts from '../../data/gifts.json';
import type { Gift } from '../../types';
import type { GiftRepository } from './GiftRepository';
import { parseGifts } from './validateGift';

/** Reads the bundled gifts through the same validator in both catalog modes. */
export class LocalGiftRepository implements GiftRepository {
  constructor(private readonly load: () => Promise<unknown> = async () => rawGifts) {}

  async getAll(): Promise<Gift[]> {
    const { gifts, errors } = parseGifts(await this.load());
    if (errors.length) console.warn('[gifts] Skipped invalid gifts:', errors);
    return gifts;
  }
}
