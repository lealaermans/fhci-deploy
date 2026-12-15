import type { Gift } from '../../types';

/** The square image box from the prototype (emoji placeholder until the database has pictures). */
export function GiftImage({ gift, className = '' }: { gift: Gift; className?: string }) {
  return (
    <div className={`gift-image ${className}`} aria-hidden>
      {gift.imageUrl ? <img src={gift.imageUrl} alt="" /> : <span>{gift.emoji ?? '🎁'}</span>}
    </div>
  );
}
