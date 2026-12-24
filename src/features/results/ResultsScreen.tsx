import { BackButton } from '../../components/BackButton';
import { BottomBar, Screen } from '../../components/Screen';
import { config } from '../../config';
import { copy } from '../../content/copy';
import { studyLog } from '../../services/studyLog';
import type { ProductLabelWeights, RankedGift } from '../../types';
import { CategoryDonut } from './CategoryDonut';
import { GiftResult } from './GiftResult';

interface Props {
  recipientName: string;
  top: RankedGift[];
  profile: ProductLabelWeights;
  canGoBack: boolean;
  onBack: () => void;
  onRestart: () => void;
  /** Label of the main button (default: "Opnieuw beginnen"). */
  restartLabel?: string;
  /** false = no "Vorige" button (e.g. looking at the recommendations again after the questionnaire). */
  showBack?: boolean;
}

/** End screen (same in both versions): donut + legend, then the top 3 rows. */
export function ResultsScreen({ recipientName, top, profile, canGoBack, onBack, onRestart, restartLabel = copy.results.restart, showBack = true }: Props) {
  const research = new URLSearchParams(window.location.search).has(config.researchQueryParam);

  return (
    <Screen className="screen--results">
      <section className="results__profile">
        <CategoryDonut
          shares={profile}
          variant="wide"
          centerLabel={copy.results.profileCenter}
          title={copy.results.profileTitle(recipientName)}
          hint={copy.results.profileHint}
        />
      </section>

      <h2 className="results__title">{copy.results.title(recipientName, top.length)}</h2>
      {top.length === 0 && <p className="status">{copy.gift.noMatches}</p>}
      <div className="results__list">
        {top.map((item) => (
          <GiftResult key={item.gift.id} item={item} />
        ))}
      </div>

      <BottomBar>
        {showBack ? (
          <BackButton label={copy.results.back} onClick={onBack} disabled={!canGoBack} disabledHint={copy.quiz.previousLimit} />
        ) : (
          <span />
        )}
        <div className="bottom-bar__right">
          {research && (
            <button type="button" className="btn btn--ghost" onClick={() => studyLog.download()}>
              {copy.results.downloadLog}
            </button>
          )}
          <button type="button" className="btn btn--primary" onClick={onRestart}>
            {restartLabel}
          </button>
        </div>
      </BottomBar>
    </Screen>
  );
}
