import { useRef, useState } from 'react';
import { FlipCard } from '../../components/FlipCard';
import { InfoButton } from '../../components/InfoButton';
import { copy } from '../../content/copy';
import type { RankedGift } from '../../types';
import { CategoryBar, CategoryBreakdown } from '../recommendations/CategoryBar';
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
  const [flipped, setFlipped] = useState(false);
  const { gift } = item;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const showGift = () => dialogRef.current?.showModal();

  return (
    <article className="gift-result">
      <span className="rank-circle rank-circle--lg gift-result__rank">{item.rank}</span>

      <div className="gift-result__image-wrap">
        <FlipCard
          flipped={flipped}
          className="gift-result__image"
          front={
            <button type="button" className="gift-details-trigger" aria-label={copy.gift.openDetails(gift.name)} aria-haspopup="dialog" onClick={showGift}>
              <GiftImage gift={gift} />
            </button>
          }
          back={<div className="gift-result__breakdown"><CategoryBreakdown weights={gift.productLabelWeights ?? gift.categories} /></div>}
        />
        <InfoButton className="gift-result__info" label={copy.results.giftInfo(gift.name)} onClick={() => setFlipped(!flipped)} active={flipped} />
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
      <GiftDetails gift={gift} dialogRef={dialogRef} />
    </article>
  );
}
