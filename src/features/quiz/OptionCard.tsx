import { useState } from 'react';
import { FlipCard } from '../../components/FlipCard';
import { InfoButton } from '../../components/InfoButton';
import { copy } from '../../content/copy';
import type { QuestionOption } from '../../types';

interface Props {
  option: QuestionOption;
  selected: boolean;
  onSelect: () => void;
  onFlip?: () => void;
}

/**
 * Tall "THIS" / "THAT" card: label strip on top, big picture below,
 * (i) just outside the top-right corner flips it to show extra info.
 */
export function OptionCard({ option, selected, onSelect, onFlip }: Props) {
  const [flipped, setFlipped] = useState(false);

  const toggle = () => {
    if (!flipped) onFlip?.();
    setFlipped(!flipped);
  };

  return (
    <div className={`option ${selected ? 'is-selected' : ''}`}>
      <InfoButton className="option__info" label={`${copy.quiz.info}: ${option.label}`} onClick={toggle} active={flipped} />
      <FlipCard
        flipped={flipped}
        className="option__card"
        front={
          <button type="button" className="option__select" onClick={onSelect} aria-pressed={selected}>
            <span className="option__label">{option.label}</span>
            <span className="option__picture" aria-hidden>
              {option.imageUrl ? <img src={option.imageUrl} alt="" /> : option.emoji}
            </span>
            <span className="option__cta" aria-hidden>{copy.quiz.choose}</span>
          </button>
        }
        back={
          <div className="option__back">
            <span className="option__label">{option.label}</span>
            <p className="option__info-text">{option.info}</p>
            <button type="button" className="btn btn--primary" onClick={onSelect}>
              {copy.quiz.choose}
            </button>
          </div>
        }
      />
    </div>
  );
}
