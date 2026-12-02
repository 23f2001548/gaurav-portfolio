import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { loadReducedEffects, loadTheme, saveReducedEffects, saveTheme } from "./preferencesStorage.js";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const PREFERS_LIGHT = "(prefers-color-scheme: light)";

function mediaQuery(query) {
  try {
    return window.matchMedia?.(query) ?? null;
  } catch {
    return null;
  }
}

/** Live value of an OS media query. Absent matchMedia reads as false. */
function useMedia(query) {
  const [matches, setMatches] = useState(() => !!mediaQuery(query)?.matches);
  useEffect(() => {
    const mq = mediaQuery(query);
    if (!mq?.addEventListener) return undefined;
    const onChange = (e) => setMatches(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/**
 * Visitor preferences, persisted.
 *
 * Precedence: an explicit choice always beats the OS hint; with no choice the
 * OS hint seeds the value. Nothing is stored until the visitor acts, so a
 * changed OS setting still takes effect for someone who never touched the
 * control.
 *
 * `reducedEffects` is the single flag the effects stage reads to switch every
 * effect off. It is mirrored onto <html data-effects="reduced"> for CSS.
 * `theme` is the theme the visitor is seeing ("light" | "dark"); data-theme is
 * written only once they choose, so tokens.css keeps its prefers-color-scheme
 * default until then.
 */
export function usePreferences() {
  const [themeChoice, setThemeChoice] = useState(loadTheme);
  const [effectsChoice, setEffectsChoice] = useState(loadReducedEffects);
  const osLight = useMedia(PREFERS_LIGHT);
  const osReducedMotion = useMedia(REDUCED_MOTION);

  const theme = themeChoice ?? (osLight ? "light" : "dark");
  const reducedEffects = effectsChoice ?? osReducedMotion;

  const setTheme = useCallback((next) => {
    if (next !== "light" && next !== "dark") return;
    setThemeChoice(next);
    saveTheme(next);
  }, []);

  const setReducedEffects = useCallback((next) => {
    setEffectsChoice(!!next);
    saveReducedEffects(!!next);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (themeChoice) root.setAttribute("data-theme", themeChoice);
    else root.removeAttribute("data-theme");
  }, [themeChoice]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (reducedEffects) root.setAttribute("data-effects", "reduced");
    else root.removeAttribute("data-effects");
  }, [reducedEffects]);

  return { theme, setTheme, reducedEffects, setReducedEffects, osReducedMotion };
}
