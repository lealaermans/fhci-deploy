/** "(↩) PREVIOUS" from the prototype. */
export function BackButton({ label, onClick, disabled = false, disabledHint }: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Shown as tooltip when the button is disabled. */
  disabledHint?: string;
}) {
  return (
    <button type="button" className="back-btn" onClick={onClick} disabled={disabled} title={disabled ? disabledHint : undefined}>
      <span className="back-btn__icon" aria-hidden>↩</span>
      {label}
    </button>
  );
}
