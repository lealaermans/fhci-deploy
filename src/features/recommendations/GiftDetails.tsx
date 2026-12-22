import { useId, type MouseEvent, type RefObject } from 'react';
import { copy } from '../../content/copy';
import type { Gift, Reason } from '../../types';
import { CategoryBar, CategoryBreakdown } from './CategoryBar';
import { ReasonList } from './ReasonList';

interface Props {
  gift: Gift;
  reasons: Reason[];
  /** Explanation written by the language model (Claude version only). */
  explanation?: string;
  dialogRef: RefObject<HTMLDialogElement>;
}

/** Window with what the gift is about (bar + percentages) first, then photo, name, description, the model's explanation (if any) and why it is recommended. */
export function GiftDetails({ gift, reasons, explanation, dialogRef }: Props) {
  const titleId = useId();
  const weights = gift.productLabelWeights ?? gift.categories;

  return (
    <dialog ref={dialogRef} className="gift-details" aria-labelledby={titleId} onClick={closeOnBackdrop}>
      <form method="dialog" className="gift-details__header">
        <p className="gift-details__composition-title">{copy.gift.compositionLabel}</p>
        <button type="submit" className="btn btn--ghost">{copy.gift.closeDetails}</button>
      </form>
      <div className="gift-details__composition">
        {/* The list below already gives the same information to screen readers. */}
        <div aria-hidden><CategoryBar weights={weights} /></div>
        <CategoryBreakdown weights={weights} />
      </div>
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
          {explanation && <p className="gift-details__explanation">{explanation}</p>}
          <ReasonList reasons={reasons} />
        </div>
      </div>
    </dialog>
  );
}

/** Tapping next to the window closes it, as people expect on a phone. */
function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  if (!inside) dialog.close();
}
