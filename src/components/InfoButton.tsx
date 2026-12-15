interface Props {
  label: string;
  onClick: () => void;
  active?: boolean;
  className?: string;
}

/** The round (i) from the prototype. */
export function InfoButton({ label, onClick, active = false, className = '' }: Props) {
  return (
    <button
      type="button"
      className={`info-btn ${active ? 'is-active' : ''} ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      aria-pressed={active}
    >
      i
    </button>
  );
}
