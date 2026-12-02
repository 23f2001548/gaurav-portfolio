/** Pressed means the light theme is showing. The name stays fixed; the state is aria-pressed. */
export default function ThemeToggle({ theme, onChange }) {
  const light = theme === "light";
  return (
    <button
      type="button"
      className="toggle"
      aria-pressed={light}
      onClick={() => onChange(light ? "dark" : "light")}
    >
      <span className="toggle__track" aria-hidden="true" />
      Light theme
    </button>
  );
}
