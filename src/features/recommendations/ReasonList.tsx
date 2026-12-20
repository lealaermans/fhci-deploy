import { copy } from '../../content/copy';
import type { Reason } from '../../types';

/** "Because you chose …": answers the key question "based on what does it recommend this?" */
export function ReasonList({ reasons }: { reasons: Reason[] }) {
  if (!reasons.length) return null;
  return (
    <ul className="reasons">
      {reasons.map((r) => (
        <li key={r.questionId}>{copy.gift.because(r.optionLabel)}</li>
      ))}
    </ul>
  );
}
