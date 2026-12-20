interface Props {
  label: string;
  onClick: () => void;
  active?: boolean;
  className?: string;
  /** The button opens a window (instead of flipping a card). */
  opensDialog?: boolean;
}

/** The round (i) from the prototype. */
export function InfoButton({ label, onClick, active = false, className = '', opensDialog = false }: Props) {
  return (
    <button
      type="button"
      className={`info-btn ${active ? 'is-active' : ''} ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      aria-pressed={opensDialog ? undefined : active}
      aria-haspopup={opensDialog ? 'dialog' : undefined}
    >
      i
    </button>
  );
}
