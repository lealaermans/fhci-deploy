import type { ReactNode } from 'react';

interface Props {
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
  className?: string;
}

/** Flashcard-style flip (users preferred this over a pop-up). Both faces share one grid cell, so the card sizes to its content. */
export function FlipCard({ flipped, front, back, className = '' }: Props) {
  // `inert` keeps the hidden face out of tab order / screen readers.
  const hidden = (h: boolean) => (h ? ({ inert: '', 'aria-hidden': true } as object) : {});
  return (
    <div className={`flip ${flipped ? 'is-flipped' : ''} ${className}`}>
      <div className="flip__inner">
        <div className="flip__face flip__front" {...hidden(flipped)}>{front}</div>
        <div className="flip__face flip__back" {...hidden(!flipped)}>{back}</div>
      </div>
    </div>
  );
}
