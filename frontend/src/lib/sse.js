// Pure, synchronous SSE frame parser for the chat endpoint. No fetch, no React.
//
// Wire format: frames separated by a blank line. Each frame is one of
//   data: {"token": "..."}   JSON-encoded, so newlines arrive as \n escapes
//   data: {"error": "..."}
//   data: [DONE]
//   : ping                   keepalive comment
// Frame boundaries are found only at blank lines, never by searching for
// "data:", so a token whose text contains "data:" is safe (and a real newline
// can never appear inside a payload, because JSON escapes it).

const FRAME_BREAK = /\r?\n\r?\n/;

function parseFrame(frame) {
  const dataLines = [];
  for (const line of frame.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue; // ":" comments and unknown fields
    const value = line.slice(5);
    dataLines.push(value.startsWith(" ") ? value.slice(1) : value);
  }
  if (dataLines.length === 0) return null;

  const payload = dataLines.join("\n");
  if (payload === "[DONE]") return { type: "done" };

  let obj;
  try {
    obj = JSON.parse(payload);
  } catch {
    return null; // a malformed frame must not poison the frames after it
  }
  if (typeof obj?.token === "string") return { type: "token", value: obj.token };
  if (typeof obj?.error === "string") return { type: "error", value: obj.error };
  return null;
}

export function createSSEParser() {
  let buffer = "";
  return {
    /** Feed decoded text; returns the complete events it finished, in order. */
    push(chunk) {
      buffer += chunk;
      const frames = buffer.split(FRAME_BREAK);
      buffer = frames.pop(); // the trailing partial frame waits for more text
      const events = [];
      for (const frame of frames) {
        const event = parseFrame(frame);
        if (event) events.push(event);
      }
      return events;
    },
  };
}
