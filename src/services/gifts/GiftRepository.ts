import type { Gift } from '../../types';

/**
 * Anything that can deliver gifts. The UI only depends on this interface,
 * so switching from the local JSON file to a real database means adding
 * a new implementation; no components need to change.
 */
export interface GiftRepository {
  getAll(): Promise<Gift[]>;
}
