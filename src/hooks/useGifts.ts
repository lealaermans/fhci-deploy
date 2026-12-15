import { useEffect, useState } from 'react';
import { giftRepository } from '../services/gifts';
import type { Gift } from '../types';

type GiftsState =
  | { status: 'loading' }
  | { status: 'ready'; gifts: Gift[] }
  | { status: 'error'; error: Error };

export function useGifts(): GiftsState {
  const [state, setState] = useState<GiftsState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    giftRepository
      .getAll()
      .then((gifts) => !cancelled && setState({ status: 'ready', gifts }))
      .catch((error: Error) => !cancelled && setState({ status: 'error', error }));
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
