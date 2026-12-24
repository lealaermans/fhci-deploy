import { useState } from 'react';
import { Screen } from '../components/Screen';
import { copy } from '../content/copy';
import type { StudyCode } from './studyConfig';

interface Props {
  participant: string;
  code: StudyCode;
  /** true after round 2: "afronden" instead of "ga verder". */
  isLast: boolean;
  onContinue: () => void;
  /** Shows the recommendations of this round again; left out when they are no longer available. */
  onReview?: () => void;
}

/** Shown after each round, while the participant fills in the researcher's questionnaire. */
export function QuestionnaireScreen({ participant, code, isLast, onContinue, onReview }: Props) {
  const text = copy.study.questionnaire;
  const [confirming, setConfirming] = useState(false);

  return (
    <Screen className="screen--intro screen--study">
      <div className="intro">
        <div className="intro__hero">
          <p className="intro__lead study-questionnaire__instruction">{text.instruction}</p>
        </div>

        <dl className="study-codes">
          <div>
            <dt>{text.participant}</dt>
            <dd data-testid="study-participant">{participant}</dd>
          </div>
          <div>
            <dt>{text.code}</dt>
            <dd data-testid="study-code">{code}</dd>
          </div>
        </dl>

        <div className="study-actions">
          {isLast ? (
            <button type="button" className="btn btn--primary" onClick={onContinue}>{text.finish}</button>
          ) : confirming ? (
            <div className="study-confirm" role="alertdialog" aria-labelledby="study-confirm-text">
              <p id="study-confirm-text">{text.confirm}</p>
              <div className="study-confirm__buttons">
                <button type="button" className="btn btn--ghost" onClick={() => setConfirming(false)} autoFocus>{text.confirmNo}</button>
                <button type="button" className="btn btn--primary" onClick={onContinue}>{text.confirmYes}</button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn--primary" onClick={() => setConfirming(true)}>{text.next}</button>
          )}
          {onReview && !confirming && (
            <button type="button" className="btn btn--ghost" onClick={onReview}>{text.reviewRecommendations}</button>
          )}
        </div>
      </div>
    </Screen>
  );
}
