import { copy } from '../../content/copy';
import type { Reason } from '../../types';

/** "Because you chose …": answers the key question "based on what does it recommend this?" */
export function ReasonList({ reasons, compact = false }: { reasons: Reason[]; compact?: boolean }) {
  if (!reasons.length) return null;
  if (compact) {
    return (
      <div className="reasons--compact">
        <span className="reasons--compact__lead">{copy.gift.becauseShort}</span>
        <ul className="reasons">
          {reasons.map((r) => (
            <li key={r.questionId} title={copy.gift.because(r.optionLabel)}>{r.optionLabel}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <ul className="reasons">
      {reasons.map((r) => (
        <li key={r.questionId}>{copy.gift.because(r.optionLabel)}</li>
      ))}
    </ul>
  );
}
