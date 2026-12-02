import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");

// Declarations of the block that follows `selector {`.
function declarations(selector) {
  const start = css.indexOf(selector + " {");
  expect(start, `block "${selector}" exists`).toBeGreaterThan(-1);
  const body = css.slice(start + selector.length + 2, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+|color-scheme)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
}

describe("light theme", () => {
  it("is declared identically in the media query and the data-theme block", () => {
    const viaMedia = declarations(':root:not([data-theme="dark"])');
    const viaAttr = declarations(':root[data-theme="light"]');
    expect(Object.keys(viaAttr).length).toBeGreaterThan(5);
    expect(viaMedia).toEqual(viaAttr);
  });

  it("keeps --on-accent theme-invariant", () => {
    expect(declarations(":root")["--on-accent"]).toBe("#070a14");
    expect(declarations(':root[data-theme="light"]')["--on-accent"]).toBeUndefined();
  });
});
