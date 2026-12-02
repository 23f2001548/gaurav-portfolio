import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { REPO_ROOT } from "../../test/repoRoot";
import { buildEntityIndex, findEntities } from "../entities";

// The real profile the backend serves; the matcher is built for this data.
const profile = JSON.parse(
  readFileSync(resolve(REPO_ROOT, "backend/data/profile.json"), "utf8"),
);
const idx = buildEntityIndex(profile);
const names = (text, i = idx) => findEntities(text, i).map((h) => h.name);

describe("findEntities", () => {
  it("matches longest first so React Router beats React", () => {
    expect(names("He used React Router here")).toEqual(["React Router"]);
  });

  it("does not match SQL inside MySQL or PostgreSQL", () => {
    expect(names("MySQL")).toEqual(["MySQL"]);
    expect(names("PostgreSQL and SQL")).toEqual(["PostgreSQL", "SQL"]);
  });

  it("does not match Java inside JavaScript", () => {
    expect(names("He writes JavaScript daily")).toEqual(["JavaScript"]);
    expect(names("Java and JavaScript")).toEqual(["Java", "JavaScript"]);
  });

  it("matches React and React Router separately when both are said", () => {
    expect(names("React and React Router")).toEqual(["React", "React Router"]);
  });

  it("handles regex-special names without throwing", () => {
    const special = buildEntityIndex({
      skills: { tools: ["Linux (WSL)", "Vue.js", "Chart.js", "C++", "Weights & Biases"] },
    });
    expect(() => findEntities("Linux (WSL) and Vue.js and C++", special)).not.toThrow();
    expect(names("Linux (WSL) and Vue.js", special)).toEqual(["Linux (WSL)", "Vue.js"]);
    expect(names("C++ and Weights & Biases", special)).toEqual(["C++", "Weights & Biases"]);
  });

  it("treats the dot in Vue.js literally", () => {
    expect(names("Vuexjs")).toEqual([]);
    expect(names("Vue.js")).toEqual(["Vue.js"]);
  });

  it("matches a name at the end of a sentence and inside punctuation", () => {
    expect(names("He uses Node.js.")).toEqual(["Node.js"]);
    expect(names("(Python), SQL; Redis!")).toEqual(["Python", "SQL", "Redis"]);
    expect(names("a Scikit-learn/PyTorch stack")).toEqual(["Scikit-learn", "PyTorch"]);
  });

  it("does not match a name glued to more word characters", () => {
    expect(names("Node.jsx")).toEqual([]);
    expect(names("Pythonic")).toEqual([]);
    expect(names("xPython")).toEqual([]);
  });

  it("is case-insensitive and reports the canonical profile name", () => {
    expect(names("pandas and PYTORCH")).toEqual(["Pandas", "PyTorch"]);
  });

  it("returns non-overlapping, correct offsets in text order", () => {
    const text = "He built Quizmaster App with Flask, Redis and Celery; he knows JavaScript, not Java. Uses Node.js.";
    const hits = findEntities(text, idx);
    expect(hits.map((h) => h.name)).toEqual([
      "Quizmaster App", "Flask", "Redis", "Celery", "JavaScript", "Java", "Node.js",
    ]);
    let prevEnd = 0;
    for (const h of hits) {
      expect(h.start).toBeGreaterThanOrEqual(prevEnd);
      expect(text.slice(h.start, h.end).toLowerCase()).toBe(h.name.toLowerCase());
      prevEnd = h.end;
    }
  });

  it("returns every occurrence of a repeated name", () => {
    expect(names("Python, python and PYTHON")).toEqual(["Python", "Python", "Python"]);
  });

  it("resolves a small alias to the canonical entity", () => {
    const hits = findEntities("He uses Postgres and sklearn", idx);
    expect(hits.map((h) => h.name)).toEqual(["PostgreSQL", "Scikit-learn"]);
    expect(hits[0]).toMatchObject({ start: 8, end: 16 });
  });

  it("returns [] rather than wrong offsets when lowercasing changes the text length", () => {
    // U+0130 lowercases to two code units, which would shift every later offset
    const text = "İ uses Python";
    expect(text.toLowerCase().length).not.toBe(text.length);
    expect(findEntities(text, idx)).toEqual([]);
  });

  it("lights nothing for names absent from the profile", () => {
    expect(names("He knows Rust, Go and Kubernetes")).toEqual([]);
    expect(findEntities("", idx)).toEqual([]);
    expect(findEntities(undefined, idx)).toEqual([]);
  });
});

describe("buildEntityIndex", () => {
  // aliases add extra entries pointing at the same canonical name, so dedupe
  const byType = (type) => [...new Set(idx.entries.filter((e) => e.type === type).map((e) => e.name))];

  it("indexes skills, project names, tech, institutions, coursework and certifications", () => {
    expect(byType("skill")).toEqual(expect.arrayContaining(["Python", "Linux (WSL)", "Tailwind CSS"]));
    expect(byType("project").sort()).toEqual(["IITM BS Hub", "Quizmaster App", "Smart MCQ Solver"]);
    expect(byType("tech")).toEqual(
      expect.arrayContaining(["Vue 3", "React 19", "Hugging Face Transformers", "Weights & Biases"]),
    );
    expect(byType("institution")).toEqual(["Indian Institute of Technology Madras"]);
    expect(byType("coursework")).toContain("Deep Learning");
    expect(byType("certification")).toHaveLength(4);
  });

  it("does not index project highlight prose", () => {
    const longest = Math.max(...idx.entries.map((e) => e.name.length));
    expect(longest).toBeLessThan(70);
    expect(idx.entries.some((e) => e.name.startsWith("Built a role-based"))).toBe(false);
  });

  it("lists a name once even when it appears in skills and project tech", () => {
    const flask = idx.entries.filter((e) => e.name === "Flask");
    expect(flask).toHaveLength(1);
    expect(flask[0].type).toBe("skill");
  });

  it("tolerates a missing or partial profile", () => {
    expect(buildEntityIndex({}).entries).toEqual([]);
    expect(buildEntityIndex(null).entries).toEqual([]);
    expect(findEntities("Python", buildEntityIndex({}))).toEqual([]);
  });
});
