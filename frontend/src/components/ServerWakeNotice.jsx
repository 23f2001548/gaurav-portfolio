/**
 * phase "waking": a polite status line. phase "down": the wait budget is spent,
 * so it becomes an alert with a way to try again. Neither disables the
 * composer; this only explains why an answer may be slow.
 */
export default function ServerWakeNotice({ phase, onRetry }) {
  if (phase === "waking") {
    return (
      <div className="notice" role="status">
        <p className="notice__text">Waking the server up. This takes about a minute on the free tier.</p>
      </div>
    );
  }
  if (phase === "down") {
    return (
      <div className="notice notice--down" role="alert">
        <p className="notice__text">The server is not responding. Try again, or come back in a few minutes.</p>
        <button type="button" className="toggle" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return null;
}
