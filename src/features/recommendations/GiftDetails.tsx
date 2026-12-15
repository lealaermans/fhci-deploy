import { useId, type RefObject } from 'react';
import { copy } from '../../content/copy';
import type { Gift } from '../../types';

export function GiftDetails({ gift, dialogRef }: { gift: Gift; dialogRef: RefObject<HTMLDialogElement> }) {
  const titleId = useId();

  return (
    <dialog ref={dialogRef} className="gift-details" aria-labelledby={titleId}>
      <form method="dialog" className="gift-details__header">
        <button type="submit" className="btn btn--ghost">{copy.gift.closeDetails}</button>
      </form>
      <div className="gift-details__body">
        <div className="gift-details__image">
          {gift.imageUrl ? (
            <img src={gift.imageUrl} alt={gift.name} loading="lazy" />
          ) : (
            <span aria-hidden>{gift.emoji ?? '🎁'}</span>
          )}
        </div>
        <div className="gift-details__text">
          <h2 id={titleId}>{gift.name}</h2>
          <p>{gift.description}</p>
        </div>
      </div>
    </dialog>
  );
}
