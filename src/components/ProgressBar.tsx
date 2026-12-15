import { copy } from '../content/copy';

/** Pill-shaped bar with "QUESTION 7/10" inside, as in the prototype. */
export function ProgressBar({ current, total }: { current: number; total: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current}>
      <div className="progress__fill" style={{ width: `${(current / total) * 100}%` }} />
      <span className="progress__label">{copy.quiz.progress(current, total)}</span>
    </div>
  );
}
