import { gsap } from "gsap";

/** Wraps every character in a span and returns the spans array. */
export function splitChars(el) {
  const text = el.textContent;
  el.textContent = "";
  el.setAttribute("aria-label", text);
  return [...text].map((ch) => {
    const span = document.createElement("span");
    span.className = "char";
    span.textContent = ch === " " ? " " : ch;
    span.setAttribute("aria-hidden", "true");
    el.appendChild(span);
    return span;
  });
}

/** Wraps every word in a span.word > span.char structure. */
export function splitWords(el) {
  const text = el.textContent.trim();
  el.textContent = "";
  el.setAttribute("aria-label", text);
  const words = text.split(" ");
  const allChars = [];
  words.forEach((word, wi) => {
    const wordSpan = document.createElement("span");
    wordSpan.className = "word";
    const chars = [...word].map((ch) => {
      const span = document.createElement("span");
      span.className = "char";
      span.textContent = ch;
      span.setAttribute("aria-hidden", "true");
      wordSpan.appendChild(span);
      return span;
    });
    allChars.push(...chars);
    el.appendChild(wordSpan);
    if (wi < words.length - 1) {
      const space = document.createTextNode(" ");
      el.appendChild(space);
    }
  });
  return allChars;
}

/** Animate chars from bottom, staggered. Returns the tween. */
export function revealChars(chars, vars = {}) {
  return gsap.to(chars, {
    translateY: "0%",
    duration: 1,
    ease: "power4.out",
    stagger: 0.025,
    ...vars,
  });
}
