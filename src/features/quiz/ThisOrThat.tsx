import type { Question } from '../../types';
import { copy } from '../../content/copy';
import { OptionCard } from './OptionCard';

interface Props {
  question: Question;
  recipientName: string;
  selectedOptionId?: string;
  onAnswer: (optionId: string) => void;
  onFlip: (optionId: string) => void;
  /** Waiting for the next question: cards can't be clicked. */
  busy?: boolean;
}

export function ThisOrThat({ question, recipientName, selectedOptionId, onAnswer, onFlip, busy = false }: Props) {
  const [a, b] = question.options;
  return (
    <section className={`this-or-that ${busy ? 'is-busy' : ''}`} aria-busy={busy}>
      <h2 className="this-or-that__prompt">{question.prompt.split('{name}').join(recipientName)}</h2>
      {/* key: flip state resets for every new question */}
      <div className="this-or-that__cards" key={question.id}>
        <OptionCard option={a} selected={selectedOptionId === a.id} onSelect={() => onAnswer(a.id)} onFlip={() => onFlip(a.id)} />
        <span className="this-or-that__or">{copy.or}</span>
        <OptionCard option={b} selected={selectedOptionId === b.id} onSelect={() => onAnswer(b.id)} onFlip={() => onFlip(b.id)} />
      </div>
    </section>
  );
}
