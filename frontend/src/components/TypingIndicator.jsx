// Shown from send until the first token: a three-dot wave and a pulsing
// skeleton line. The announcement for screen readers lives in ChatWindow's
// status region, so this is purely visual.
export default function TypingIndicator() {
  return (
    <div className="typing" data-testid="typing-indicator" aria-hidden="true">
      <span className="typing__dots">
        <span className="typing__dot" />
        <span className="typing__dot" />
        <span className="typing__dot" />
      </span>
      <span className="typing__line" />
    </div>
  );
}
