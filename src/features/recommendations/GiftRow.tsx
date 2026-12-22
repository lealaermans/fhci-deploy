import { useRef, useState } from 'react';
import { FlipCard } from '../../components/FlipCard';
import { InfoButton } from '../../components/InfoButton';
import { copy } from '../../content/copy';
import type { RankedGift } from '../../types';
import { CategoryBar } from './CategoryBar';
import { GiftDetails } from './GiftDetails';
import { GiftImage } from './GiftImage';
import { MatchBadge } from './MatchBadge';
import { RankChange } from './RankChange';
import { ReasonList } from './ReasonList';

/**
 * One row of the live top 3: ① [image] colour bar / TITEL (i).
 * (i) flips the row to show price + why it is recommended.
 */
export function GiftRow({ item }: { item: RankedGift }) {
  const [open, setOpen] = useState(false);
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
      <FlipCard
        flipped={open}
        className="gift-row__main"
        front={
          <>
            <CategoryBar weights={gift.productLabelWeights ?? gift.categories} />
            <div className="gift-row__title">
              <button type="button" className="gift-details-trigger gift-row__name" aria-haspopup="dialog" onClick={showGift}>
                {gift.name}
              </button>
              <InfoButton label={copy.live.giftInfo(gift.name)} onClick={() => setOpen(true)} />
            </div>
            <MatchBadge percent={item.matchPercent} delta={item.matchDelta} />
          </>
        }
        back={
          <div className="gift-row__back">
            {item.explanation ? <p className="gift-row__explanation" title={item.explanation}>{item.explanation}</p> : <ReasonList reasons={item.reasons} compact />}
            <InfoButton label={copy.quiz.flipBack} onClick={() => setOpen(false)} active />
          </div>
        }
      />
      <GiftDetails gift={gift} dialogRef={dialogRef} />
    </li>
  );
}
