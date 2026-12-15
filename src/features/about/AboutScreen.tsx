import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Screen } from '../../components/Screen';
import { copy } from '../../content/copy';
import { ageGroups, budgetSlider, hobbies } from '../../data/about';
import type { AboutRecipient } from '../../types';

interface Props {
  recipientName: string;
  onDone: (about: AboutRecipient) => void;
}

/**
 * General questions about the recipient (age, hobbies, budget), on one screen,
 * between the intro and the this/that questions. Same in /live and /static.
 */
export function AboutScreen({ recipientName, onDone }: Props) {
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null);
  const [budgetPos, setBudgetPos] = useState<number>(budgetSlider.initial);
  // Separate "doesn't matter" button; touching the slider turns it off again.
  const [noLimit, setNoLimit] = useState(false);
  const budgetMax = noLimit ? null : budgetPos;
  const [hobbyIds, setHobbyIds] = useState<string[]>([]);
  const [triedSubmit, setTriedSubmit] = useState(false);

  const complete = ageGroupId !== null;

  const toggleHobby = (id: string) =>
    setHobbyIds((ids) => (ids.includes(id) ? ids.filter((h) => h !== id) : [...ids, id]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!complete) {
      setTriedSubmit(true);
      return;
    }
    // Keep hobbies in catalogue order, so the same choice always gives the same result.
    const ordered = hobbies.map((h) => h.id).filter((id) => hobbyIds.includes(id));
    onDone({ ageGroupId, budgetMax, hobbyIds: ordered });
  };

  return (
    <Screen className="screen--about">
      <form className="about" onSubmit={submit}>
        <header className="about__header">
          <p className="about__eyebrow">{copy.about.eyebrow}</p>
          <h1>{copy.about.title(recipientName)}</h1>
          <p className="about__lead">{copy.about.lead}</p>
        </header>

        <Group label={copy.about.ageLabel(recipientName)} missing={triedSubmit && !ageGroupId}>
          {ageGroups.map((a) => (
            <Chip key={a.id} selected={ageGroupId === a.id} onClick={() => setAgeGroupId(a.id)} role="radio">
              {a.label}
            </Chip>
          ))}
        </Group>

        <Group label={copy.about.hobbiesLabel(recipientName)} hint={copy.about.hobbiesHint}>
          {hobbies.map((h) => (
            <Chip key={h.id} selected={hobbyIds.includes(h.id)} onClick={() => toggleHobby(h.id)}>
              <span aria-hidden>{h.emoji}</span> {h.label}
            </Chip>
          ))}
        </Group>

        <fieldset className={`about__group about__budget ${noLimit ? 'is-no-limit' : ''}`}>
          <legend>{copy.about.budgetLabel}</legend>
          <output className="budget__value" htmlFor="budget-slider" aria-live="polite">
            {copy.about.budgetValue(budgetMax)}
          </output>
          <input
            id="budget-slider"
            type="range"
            className="budget__slider"
            min={budgetSlider.min}
            max={budgetSlider.max}
            step={budgetSlider.step}
            value={budgetPos}
            onPointerDown={() => setNoLimit(false)}
            onChange={(e) => {
              setBudgetPos(Number(e.target.value));
              setNoLimit(false);
            }}
            aria-valuetext={copy.about.budgetValue(budgetMax)}
            style={{ '--fill': `${((budgetPos - budgetSlider.min) / (budgetSlider.max - budgetSlider.min)) * 100}%` } as CSSProperties}
          />
          <div className="budget__scale" aria-hidden>
            <span>€ {budgetSlider.min}</span>
            <span>€ {budgetSlider.max}</span>
          </div>
          <div className="chips budget__no-limit">
            <Chip selected={noLimit} onClick={() => setNoLimit(!noLimit)}>
              {copy.about.budgetValue(null)}
            </Chip>
          </div>
        </fieldset>

        <div className="about__footer">
          {triedSubmit && !complete && <p className="about__missing" role="alert">{copy.about.missing}</p>}
          <button type="submit" className="btn btn--primary about__next" aria-disabled={!complete}>
            {copy.about.next}
          </button>
        </div>
      </form>
    </Screen>
  );
}

function Group({ label, hint, missing = false, children }: { label: string; hint?: string; missing?: boolean; children: ReactNode }) {
  return (
    <fieldset className={`about__group ${missing ? 'is-missing' : ''}`}>
      <legend>{label}</legend>
      {hint && <p className="about__hint">{hint}</p>}
      <div className="chips">{children}</div>
    </fieldset>
  );
}

function Chip({ selected, onClick, role, children }: { selected: boolean; onClick: () => void; role?: 'radio'; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`chip ${selected ? 'is-selected' : ''}`}
      onClick={onClick}
      role={role}
      aria-checked={role === 'radio' ? selected : undefined}
      aria-pressed={role === 'radio' ? undefined : selected}
    >
      {children}
    </button>
  );
}
