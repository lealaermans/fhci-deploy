import { copy } from '../../content/copy';
import type { ProductLabelWeights, RankedGift } from '../../types';
import { CategoryDonut } from '../results/CategoryDonut';
import { GiftRow } from './GiftRow';

interface Props {
  top: RankedGift[];
  profile: ProductLabelWeights;
  updateKey: string;
  hasPreferences: boolean;
  /** A new answer is being processed (Claude version): dim the top 3 until it is back. */
  updating?: boolean;
}

/**
 * The band between the progress bar and the this/that cards (only in /live):
 * donut + legend on the left, top 3 on the right.
 */
export function LivePanel({ top, profile, updateKey, hasPreferences, updating = false }: Props) {
  return (
    <section className={`live-panel ${updating ? 'is-updating' : ''}`} aria-label={copy.live.title} aria-busy={updating}>
      <div className="live-panel__band">
        <div className="live-panel__profile">
          <CategoryDonut shares={profile} variant="compact" centerLabel={copy.results.profileCenter} />
        </div>

        <div className="live-panel__top">
          <h2 className="live-panel__title">
            <span className="live-dot" aria-hidden /> {copy.live.title}
            <span className="live-panel__subtitle">· {copy.live.subtitle}</span>
          </h2>
          {top.length === 0 ? (
            <>
              {!hasPreferences && (
                <ol className="gift-rows" aria-hidden="true">
                  {[1, 2, 3].map((n) => (
                    <li key={n} className="gift-row is-placeholder">
                      <div className="gift-row__rank"><span className="rank-circle">{n}</span></div>
                      <div className="gift-image gift-row__image" />
                      <div className="gift-row__main"><div className="category-bar" /></div>
                    </li>
                  ))}
                </ol>
              )}
              <p className="live-panel__empty">{hasPreferences ? copy.gift.noMatches : copy.live.empty}</p>
            </>
          ) : (
            // key = updateKey: remount so the "just changed" animations replay after each answer
            <ol key={updateKey} className="gift-rows">
              {top.map((item) => (
                <GiftRow key={item.gift.id} item={item} />
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
