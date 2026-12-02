import { MAX_MESSAGE_CHARS } from "./ChatInput.jsx";

// Backend cap on a conversation (MAX_MESSAGES); named in the 422/413 copy.
const MAX_CONVERSATION_MESSAGES = 100;
const fmt = (n) => n.toLocaleString("en-US");

/** Copy for each failure, chosen by cause (status / kind), never by message text. */
function errorCopy(error) {
  if (error.kind === "truncated") {
    return "The answer was cut off before it finished. The text above is partial.";
  }
  if (error.kind === "stream") {
    return error.message;
  }
  switch (error.status) {
    case 503:
      return "The assistant is not available yet. The server has no language model configured, so it cannot answer. Try again later.";
    case 429:
      return "Too many questions in a short time. Wait a moment, then retry.";
    case 422:
    case 413:
      return `That message was too long. A message can hold ${fmt(MAX_MESSAGE_CHARS)} characters and a conversation ${fmt(MAX_CONVERSATION_MESSAGES)} messages. Shorten the message or clear the chat, then retry.`;
    case 0:
      return "Cannot reach the server. Check the connection, then retry.";
    default:
      return `The server returned an error (status ${error.status}). Retry.`;
  }
}

export default function ErrorBanner({ error, onRetry }) {
  return (
    <div className="error" role="alert">
      <p className="error__text">{errorCopy(error)}</p>
      <button type="button" className="text-button" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}
