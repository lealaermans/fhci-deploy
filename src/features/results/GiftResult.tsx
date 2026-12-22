import { useRef } from 'react';
import { InfoButton } from '../../components/InfoButton';
import { copy } from '../../content/copy';
import type { RankedGift } from '../../types';
import { CategoryBar } from '../recommendations/CategoryBar';
import { GiftDetails } from '../recommendations/GiftDetails';
import { GiftImage } from '../recommendations/GiftImage';
import { MatchBadge } from '../recommendations/MatchBadge';
import { ReasonList } from '../recommendations/ReasonList';

/**
 * Result row from the prototype:
 *  ①            ▬▬▬▬▬▬▬▬ (colour bar)
 *  [image (i)]  TITEL            €€€
 *               [ description box   ]
 */
export function GiftResult({ item }: { item: RankedGift }) {
  const { gift } = item;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const showGift = () => dialogRef.current?.showModal();

  return (
    <article className="gift-result">
      <span className="rank-circle rank-circle--lg gift-result__rank">{item.rank}</span>

      <div className="gift-result__image-wrap">
        <button type="button" className="gift-details-trigger gift-result__image" aria-label={copy.gift.openDetails(gift.name)} aria-haspopup="dialog" onClick={showGift}>
          <GiftImage gift={gift} />
        </button>
        <InfoButton className="gift-result__info" label={copy.gift.info(gift.name)} onClick={showGift} opensDialog />
      </div>

      <CategoryBar weights={gift.productLabelWeights ?? gift.categories} />

      <div className="gift-result__title">
        <h3>
          <button type="button" className="gift-details-trigger" aria-haspopup="dialog" onClick={showGift}>
            {gift.name}
          </button>
        </h3>
        <span className="gift-result__price">{copy.gift.price(gift.price)}</span>
      </div>

      <div className="gift-result__description">
        <MatchBadge percent={item.matchPercent} />
        {gift.primaryGiftCategory && <p><strong>Categorie</strong> {gift.primaryGiftCategory}</p>}
        <p>{gift.description}</p>
        {item.explanation && <p className="gift-result__explanation">{item.explanation}</p>}
        <ReasonList reasons={item.reasons} />
      </div>
      <GiftDetails gift={gift} reasons={item.reasons} explanation={item.explanation} dialogRef={dialogRef} />
    </article>
  );
}
