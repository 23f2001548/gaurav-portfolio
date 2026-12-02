// The AI core. CSS-only for now: a later stage swaps the internals (canvas /
// WebGL) without changing this prop contract. `state` is one of CORE_STATES
// ("idle" | "listening" | "thinking" | "speaking") from state/coreState.js.
export default function CoreOrb({ state = "idle", size = "lg", testId = "core-orb" }) {
  return (
    <span
      className={`core-orb core-orb--${size}`}
      data-testid={testId}
      data-state={state}
      aria-hidden="true"
    />
  );
}
