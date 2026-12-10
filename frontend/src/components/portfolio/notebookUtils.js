/**
 * Split text into [firstSentence, remainder] on a sentence-ending period
 * followed by whitespace and an uppercase letter (avoids splitting on "Vue.js.").
 */
export function splitFirstSentence(text) {
  if (!text) return ["", ""];
  const match = text.match(/\.\s+(?=[A-Z])/);
  if (!match || match.index === undefined) return [text, ""];
  const cut = match.index + 1;
  return [text.slice(0, cut), text.slice(cut).trim()];
}
