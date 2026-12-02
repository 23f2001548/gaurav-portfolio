import { useEffect, useState } from "react";

// Verbatim from the build prompt's signature effect 4 (decoding hero text).
export const TYPEWRITER_LINES = [
  "Data Science student at IIT Madras",
  "Builds end-to-end ML and web apps",
  "Ask my AI anything",
];

const TYPE_MS = 55;
const HOLD_MS = 1800;
const ERASE_MS = 25;
const GAP_MS = 250;

/** Types each line, holds, erases, moves on. A static first line when reduced. */
function useTypewriter(reduced) {
  const [line, setLine] = useState(0);
  const [count, setCount] = useState(0);
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    if (reduced) return undefined;
    const full = TYPEWRITER_LINES[line];
    let delay;
    let step;
    if (!erasing && count < full.length) {
      delay = TYPE_MS;
      step = () => setCount(count + 1);
    } else if (!erasing) {
      delay = HOLD_MS;
      step = () => setErasing(true);
    } else if (count > 0) {
      delay = ERASE_MS;
      step = () => setCount(count - 1);
    } else {
      delay = GAP_MS;
      step = () => {
        setErasing(false);
        setLine((line + 1) % TYPEWRITER_LINES.length);
      };
    }
    const timer = setTimeout(step, delay);
    return () => clearTimeout(timer);
  }, [reduced, line, count, erasing]);

  return reduced ? TYPEWRITER_LINES[0] : TYPEWRITER_LINES[line].slice(0, count);
}

export default function Hero({ profile, reducedEffects, onStart }) {
  const text = useTypewriter(reducedEffects);
  return (
    <section className="hero" aria-label="Introduction">
      <h1 className="hero__name">{profile?.name ?? "Chat with this candidate"}</h1>
      {profile?.headline && <p className="hero__headline text-secondary">{profile.headline}</p>}
      <p className="hero__line">
        <span data-typewriter aria-hidden="true" className="hero__type">
          {text}
        </span>
        <span className="visually-hidden">{TYPEWRITER_LINES.join(". ")}</span>
      </p>
      <button type="button" className="hero__cta" onClick={onStart}>
        Start chatting
      </button>
    </section>
  );
}
