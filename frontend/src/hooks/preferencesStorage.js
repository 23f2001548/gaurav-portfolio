// Guarded localStorage wrappers for the two visitor preferences, in the same
// style as lib/storage.js: private-mode browsers throw on any access, so every
// read falls back to "no stored choice" and every write is best-effort.
// null means the visitor has not chosen, so the OS default applies.
// (Lives beside the hook rather than in lib/storage.js, which is frozen.)

const THEME_KEY = "cwg.theme";
const EFFECTS_KEY = "cwg.reducedEffects";

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // quota exceeded / storage unavailable: the choice lasts for this visit only
  }
}

export function loadTheme() {
  const v = read(THEME_KEY);
  return v === "light" || v === "dark" ? v : null;
}

export function saveTheme(theme) {
  if (theme === "light" || theme === "dark") write(THEME_KEY, theme);
}

export function loadReducedEffects() {
  const v = read(EFFECTS_KEY);
  return v === "true" ? true : v === "false" ? false : null;
}

export function saveReducedEffects(value) {
  write(EFFECTS_KEY, value ? "true" : "false");
}
