/**
 * Pressed means effects are reduced. When the OS asks for reduced motion but
 * the visitor has switched reduction off, the control says so, so the
 * unpressed state never implies nothing is being overridden.
 */
export default function EffectsToggle({ reduced, osReduced, onChange }) {
  const overriding = osReduced && !reduced;
  return (
    <span className="toggle-group">
      <button
        type="button"
        className="toggle"
        aria-pressed={reduced}
        aria-describedby={overriding ? "effects-hint" : undefined}
        onClick={() => onChange(!reduced)}
      >
        <span className="toggle__track" aria-hidden="true" />
        Reduce effects
      </button>
      {overriding && (
        <span id="effects-hint" className="toggle__hint text-secondary">
          Your system asks for reduced motion, but effects are on because you chose that here.
        </span>
      )}
    </span>
  );
}
