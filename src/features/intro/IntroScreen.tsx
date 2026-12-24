import { useState, type FormEvent } from 'react';
import { Screen } from '../../components/Screen';
import { copy } from '../../content/copy';
import type { QuizMode } from '../../types';

/** Decorative gift tiles at the top (emoji from the gift catalogue). */
const heroTiles = ['🪁', '🎨', '📚', '🎧', '🎲', '🌌'];

interface Props {
  mode: QuizMode;
  onStart: (name: string) => void;
  /** Study flow: the name is already known (start screen) and shown read-only. */
  presetName?: string;
}

/**
 * Not in the paper prototype, but needed: without context testers didn't know
 * what the app was for, how to start, or that they answer *for someone else*.
 */
export function IntroScreen({ mode, onStart, presetName }: Props) {
  const [name, setName] = useState(presetName ?? '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onStart(name);
  };

  return (
    <Screen className="screen--intro">
      <div className="intro">
        <div className="intro__hero">
          <div className="intro__tiles" aria-hidden>
            {heroTiles.map((emoji) => (
              <span key={emoji} className="intro__tile">{emoji}</span>
            ))}
            <span className="intro__tile intro__tile--main">🎁</span>
          </div>
          <h1>{copy.intro.title}</h1>
          <p className="intro__lead">{copy.intro.lead}</p>
        </div>

        <ol className="intro__steps">
          {copy.intro.steps.map((step, i) => (
            <li key={i}>
              <span className="rank-circle">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>

        <p className="intro__mode-hint">{copy.intro.modeHint[mode]}</p>

        <form onSubmit={submit} className="intro__form">
          <label htmlFor="recipient-name">{copy.intro.nameLabel}</label>
          <input
            id="recipient-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            readOnly={presetName !== undefined}
            placeholder={copy.intro.namePlaceholder}
            autoComplete="off"
            maxLength={40}
          />
          <button type="submit" className="btn btn--primary">{copy.intro.start}</button>
        </form>
      </div>
    </Screen>
  );
}
