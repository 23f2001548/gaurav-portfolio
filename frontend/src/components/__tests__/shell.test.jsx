import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { ApiError } from "../../api.js";

vi.mock("../../api.js", async (importOriginal) => ({
  ...(await importOriginal()),
  health: vi.fn(),
  getProfile: vi.fn(),
}));

import { health, getProfile } from "../../api.js";
import App from "../../App.jsx";

const PROFILE = {
  name: "Test Person",
  headline: "Tester of things",
  location: "Nowhere",
  links: {
    github: "https://example.test/gh/tp",
    email: "tp@example.test",
    zzcustom: "https://example.test/zz",
  },
};

const TYPEWRITER = [
  "Data Science student at IIT Madras",
  "Builds end-to-end ML and web apps",
  "Ask my AI anything",
];

/** Control what the OS reports. Anything unlisted does not match. */
function setOs({ reduce = false, light = false } = {}) {
  window.matchMedia = vi.fn((query) => ({
    matches:
      (query.includes("prefers-reduced-motion") && reduce) ||
      (query.includes("prefers-color-scheme: light") && light),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
}

const flush = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

async function mountApp() {
  const view = render(<App />);
  await flush(0);
  return view;
}

const wakeText = /waking the server up/i;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-effects");
  setOs();
  health.mockReset().mockResolvedValue(true);
  getProfile.mockReset().mockResolvedValue(PROFILE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("profile-driven content", () => {
  it("renders name, headline and links from the profile, and nothing hard-coded", async () => {
    await mountApp();
    expect(screen.getByRole("heading", { level: 1, name: "Test Person" })).toBeTruthy();
    expect(screen.getAllByText("Tester of things").length).toBeGreaterThan(0);

    const nav = screen.getByRole("navigation", { name: /profile links/i });
    const hrefs = Array.from(nav.querySelectorAll("a")).map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("https://example.test/gh/tp");
    expect(hrefs).toContain("mailto:tp@example.test");
    expect(hrefs).toContain("https://example.test/zz");
    expect(hrefs).toHaveLength(3);

    // The chat's own authored copy (suggested questions, composer label) is owned by
    // other components, so the check covers what this shell renders.
    const shell = document.querySelector("[data-shell]");
    expect(shell).not.toBeNull();
    const own = shell.cloneNode(true);
    own.querySelector(".chat")?.remove();
    expect(own.textContent).not.toMatch(/gaurav|jha/i);
    expect(own.innerHTML).not.toMatch(/gaurav|jha/i);
  });

  it("cycles the three typewriter strings verbatim", async () => {
    await mountApp();
    const seen = new Set();
    const line = () => document.querySelector("[data-typewriter]");
    for (let i = 0; i < 600; i++) {
      await flush(50);
      seen.add(line().textContent);
    }
    for (const s of TYPEWRITER) expect(seen.has(s)).toBe(true);
  });

  it("start chatting focuses the composer", async () => {
    await mountApp();
    fireEvent.click(screen.getByRole("button", { name: "Start chatting" }));
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });
});

describe("theme", () => {
  it("sets data-theme and persists the choice across remounts", async () => {
    const first = await mountApp();
    const toggle = screen.getByRole("button", { name: /light theme/i });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(screen.getByRole("button", { name: /light theme/i }).getAttribute("aria-pressed")).toBe("true");

    first.unmount();
    document.documentElement.removeAttribute("data-theme");
    await mountApp();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(screen.getByRole("button", { name: /light theme/i }).getAttribute("aria-pressed")).toBe("true");
  });

  it("leaves the attribute unset until the visitor chooses, so the OS default applies", async () => {
    setOs({ light: true });
    await mountApp();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    // The toggle reports the theme the visitor is actually seeing.
    expect(screen.getByRole("button", { name: /light theme/i }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /light theme/i }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });
});

describe("reduced effects", () => {
  const effects = () => screen.getByRole("button", { name: /reduce effects/i });

  it("defaults off with no OS preference, and persists a choice", async () => {
    const first = await mountApp();
    expect(effects().getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.hasAttribute("data-effects")).toBe(false);
    fireEvent.click(effects());
    expect(effects().getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.getAttribute("data-effects")).toBe("reduced");
    first.unmount();
    document.documentElement.removeAttribute("data-effects");
    await mountApp();
    expect(effects().getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.getAttribute("data-effects")).toBe("reduced");
  });

  it("defaults on under prefers-reduced-motion", async () => {
    setOs({ reduce: true });
    await mountApp();
    expect(effects().getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.getAttribute("data-effects")).toBe("reduced");
  });

  it("lets an explicit choice override the OS hint, persists it, and says so", async () => {
    setOs({ reduce: true });
    const first = await mountApp();
    expect(screen.queryByText(/your system asks for reduced motion/i)).toBeNull();
    fireEvent.click(effects());
    expect(effects().getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.hasAttribute("data-effects")).toBe(false);
    // The label never lies: the OS hint and the visitor's override are both stated.
    const hint = screen.getByText(/your system asks for reduced motion/i);
    expect(document.getElementById(effects().getAttribute("aria-describedby"))).toBe(hint);

    first.unmount();
    await mountApp();
    expect(effects().getAttribute("aria-pressed")).toBe("false");
  });

  it("returns to the OS default when the visitor turns it back on", async () => {
    setOs({ reduce: true });
    await mountApp();
    fireEvent.click(effects());
    fireEvent.click(effects());
    expect(effects().getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText(/your system asks for reduced motion/i)).toBeNull();
  });

  it("stops the typewriter when effects are reduced, showing the first line", async () => {
    setOs({ reduce: true });
    await mountApp();
    await flush(5000);
    expect(document.querySelector("[data-typewriter]").textContent).toBe(TYPEWRITER[0]);
  });
});

describe("cold start", () => {
  it("does not show the notice when the server answers promptly", async () => {
    await mountApp();
    await flush(5000);
    expect(screen.queryByText(wakeText)).toBeNull();
  });

  it("shows the waking notice once health has been slow for 2s, not before", async () => {
    health.mockReturnValue(new Promise(() => {}));
    await mountApp();
    await flush(1900);
    expect(screen.queryByText(wakeText)).toBeNull();
    await flush(200);
    const notice = screen.getByText("Waking the server up. This takes about a minute on the free tier.");
    expect(notice.closest("[role='status']")).not.toBeNull();
  });

  it("hides the notice once health resolves", async () => {
    let resolve;
    health.mockReturnValue(new Promise((r) => (resolve = r)));
    await mountApp();
    await flush(2500);
    expect(screen.getByText(wakeText)).toBeTruthy();
    await act(async () => resolve(true));
    await flush(0);
    expect(screen.queryByText(wakeText)).toBeNull();
  });

  it("keeps probing after failures and recovers when the server wakes", async () => {
    health.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValue(true);
    await mountApp();
    await flush(2500);
    expect(screen.getByText(wakeText)).toBeTruthy();
    await flush(10_000);
    expect(health.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText(wakeText)).toBeNull();
  });

  it("keeps the composer usable while the server is waking", async () => {
    health.mockReturnValue(new Promise(() => {}));
    await mountApp();
    await flush(3000);
    expect(screen.getByText(wakeText)).toBeTruthy();
    expect(screen.getByRole("textbox").disabled).toBe(false);
  });

  it("gives up after the budget with a retry, and the retry probes again", async () => {
    health.mockResolvedValue(false);
    await mountApp();
    await flush(95_000);
    expect(screen.queryByText(wakeText)).toBeNull();
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toMatch(/not responding/i);
    const calls = health.mock.calls.length;
    await flush(30_000);
    expect(health.mock.calls.length).toBe(calls); // stopped, not polling forever

    health.mockResolvedValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush(0);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(health.mock.calls.length).toBeGreaterThan(calls);
  });

  it("cancels the probe loop on unmount", async () => {
    health.mockReturnValue(new Promise(() => {}));
    const view = await mountApp();
    const { signal } = health.mock.calls[0][0];
    expect(signal.aborted).toBe(false);
    view.unmount();
    expect(signal.aborted).toBe(true);
  });
});

describe("profile failure", () => {
  it("shows a friendly error with retry, and the chat still renders", async () => {
    getProfile.mockRejectedValue(new ApiError(500));
    await mountApp();
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toMatch(/could not load the profile/i);
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("retry refetches and recovers", async () => {
    getProfile.mockRejectedValueOnce(new ApiError(0)).mockResolvedValue(PROFILE);
    await mountApp();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await flush(0);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Test Person" })).toBeTruthy();
    expect(getProfile).toHaveBeenCalledTimes(2);
  });

  it("does not request the profile, or show an error, while the server is still waking", async () => {
    health.mockReturnValue(new Promise(() => {}));
    await mountApp();
    await flush(3000);
    expect(screen.getByText(wakeText)).toBeTruthy();
    expect(getProfile).not.toHaveBeenCalled();
    expect(screen.queryByText(/could not load the profile/i)).toBeNull();
  });

  it("loads the profile once the server wakes", async () => {
    let resolve;
    health.mockReturnValue(new Promise((r) => (resolve = r)));
    await mountApp();
    await flush(3000);
    await act(async () => resolve(true));
    await flush(0);
    expect(screen.getByRole("heading", { level: 1, name: "Test Person" })).toBeTruthy();
  });
});
