// The VISUAL state machine for the orb. Deliberately separate from
// useChatStream's `status` (idle|thinking|speaking|error), which describes the
// network request; this one adds `listening` (keystrokes) and has no `error`.
// A later task derives events for this machine from the hook's transitions.

export const CORE_STATES = ["idle", "listening", "thinking", "speaking"];

// state -> { event -> next state }. Anything absent is an illegal event.
const TRANSITIONS = {
  idle: { TYPE: "listening", SEND: "thinking" }, // SEND from idle: suggestion chips send without typing
  listening: { TYPE: "listening", SEND: "thinking" },
  thinking: { FIRST_TOKEN: "speaking", DONE: "idle" }, // DONE here = stream ended with no tokens
  speaking: { DONE: "idle" },
};

export function nextCoreState(current, event) {
  if (event === "ABORT") return "idle";
  const row = Object.hasOwn(TRANSITIONS, current) ? TRANSITIONS[current] : null;
  return row && Object.hasOwn(row, event) ? row[event] : current;
}
