import { useRef } from 'react';
import { InfoButton } from '../../components/InfoButton';
import { copy } from '../../content/copy';
import type { RankedGift } from '../../types';
import { CategoryBar } from './CategoryBar';
import { GiftDetails } from './GiftDetails';
import { GiftImage } from './GiftImage';
import { MatchBadge } from './MatchBadge';
import { RankChange } from './RankChange';

/**
 * One row of the live top 3: ① [image] colour bar / TITEL (i).
 * Photo, name and (i) all open the same window: what the gift is about and why it is recommended.
 */
export function GiftRow({ item }: { item: RankedGift }) {
  const { gift } = item;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const showGift = () => dialogRef.current?.showModal();
  const changed = item.movement !== 'same';

  return (
    <li className={`gift-row ${changed ? `is-changed is-${item.movement}` : ''}`}>
      <div className="gift-row__rank">
        <span className="rank-circle">{item.rank}</span>
        <RankChange movement={item.movement} />
      </div>
      <button
        type="button"
        className="gift-details-trigger gift-row__image"
        aria-label={copy.gift.openDetails(gift.name)}
        aria-haspopup="dialog"
        onClick={showGift}
      >
        <GiftImage gift={gift} />
      </button>
      <div className="gift-row__main">
        <CategoryBar weights={gift.productLabelWeights ?? gift.categories} />
        <div className="gift-row__title">
          <button type="button" className="gift-details-trigger gift-row__name" aria-haspopup="dialog" onClick={showGift}>
            {gift.name}
          </button>
          <InfoButton label={copy.gift.info(gift.name)} onClick={showGift} opensDialog />
        </div>
        <MatchBadge percent={item.matchPercent} delta={item.matchDelta} />
      </div>
      <GiftDetails gift={gift} reasons={item.reasons} explanation={item.explanation} dialogRef={dialogRef} />
    </li>
  );
}
