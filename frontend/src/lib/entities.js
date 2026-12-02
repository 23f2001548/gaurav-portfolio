// Entity matcher: finds profile entities in free text (streamed AI answers).
// Anything not in the profile matches nothing, which is the point: the graph
// only lights what the verified profile actually contains.
//
// Matching is a literal, case-insensitive substring scan (no RegExp built from
// names), so metacharacters in `Vue.js`, `Linux (WSL)`, `C++` need no escaping
// and cannot throw or over-match. A hit counts only if the characters
// immediately around it are not letters/digits/underscore. We do not use \b:
// it is defined by the *name's own* first/last character, so it misbehaves for
// names ending in `)` or `+` and says nothing sensible next to `.`. Checking the
// neighbours directly gives "Node.js." -> match, "Node.jsx" -> no, "MySQL" ->
// no SQL, "JavaScript" -> no Java.
//
// Assumption: toLowerCase() preserves length, so offsets found in the lowered
// text index the original. Characters like U+0130 break that; if the lengths
// differ we return [] (under-lighting is the safe failure, wrong ranges are not).
//
// Overlaps resolve longest-first (React Router beats React), then leftmost.

const WORD_CHAR = /[\p{L}\p{N}_]/u;

// Small alias map: alias -> canonical profile name. Applied only when the
// canonical name exists in the profile, so it can never invent an entity.
const ALIASES = {
  postgres: "PostgreSQL",
  sklearn: "Scikit-learn",
  "scikit learn": "Scikit-learn",
  vue: "Vue.js",
  "w&b": "Weights & Biases",
  "iit madras": "Indian Institute of Technology Madras",
  iitm: "Indian Institute of Technology Madras",
};

// Highlights are deliberately NOT indexed: they are full prose sentences, not
// entity names. The entities they mention (Redis, Celery...) are already
// indexed via skills and project tech.
export function buildEntityIndex(profile) {
  const byKey = new Map(); // lowercase text -> { name, type }
  const add = (text, type, name = text) => {
    if (typeof text !== "string") return;
    const key = text.trim().toLowerCase();
    if (!key || byKey.has(key)) return; // first source wins (skills before project tech)
    byKey.set(key, { name: name.trim(), type });
  };
  const addAll = (list, type) => Array.isArray(list) && list.forEach((t) => add(t, type));

  const skills = profile?.skills;
  if (skills && typeof skills === "object") {
    for (const group of Object.values(skills)) addAll(group, "skill");
  }
  const projects = Array.isArray(profile?.projects) ? profile.projects : [];
  for (const p of projects) {
    add(p?.name, "project");
    addAll(p?.tech, "tech");
  }
  const education = Array.isArray(profile?.education) ? profile.education : [];
  for (const e of education) {
    add(e?.institution, "institution");
    addAll(e?.coursework, "coursework");
  }
  const certs = Array.isArray(profile?.certifications) ? profile.certifications : [];
  for (const c of certs) add(c?.title, "certification");

  const entries = [...byKey.entries()].map(([key, v]) => ({ key, ...v }));
  for (const [alias, canonical] of Object.entries(ALIASES)) {
    const target = byKey.get(canonical.toLowerCase());
    if (target && !byKey.has(alias)) entries.push({ key: alias, ...target });
  }
  // Longest first so longer names claim text before their substrings.
  entries.sort((a, b) => b.key.length - a.key.length || a.key.localeCompare(b.key));
  return { entries };
}

function isBoundary(text, i) {
  // true when position i is outside text or the char there is not a word char
  return i < 0 || i >= text.length || !WORD_CHAR.test(text[i]);
}

export function findEntities(text, index) {
  if (typeof text !== "string" || !text || !index?.entries?.length) return [];
  const lower = text.toLowerCase();
  if (lower.length !== text.length) return [];
  const claimed = new Uint8Array(text.length);
  const hits = [];

  for (const { key, name, type } of index.entries) {
    let from = 0;
    for (;;) {
      const start = lower.indexOf(key, from);
      if (start === -1) break;
      const end = start + key.length;
      from = start + 1;
      if (!isBoundary(text, start - 1) || !isBoundary(text, end)) continue;
      let free = true;
      for (let i = start; i < end; i++) if (claimed[i]) { free = false; break; }
      if (!free) continue;
      claimed.fill(1, start, end);
      hits.push({ name, type, start, end });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}
