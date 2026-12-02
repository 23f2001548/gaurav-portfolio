import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { StrictMode } from "react";
import { render, screen, within, fireEvent, act, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ChatWindow from "../ChatWindow.jsx";
import MessageBubble from "../MessageBubble.jsx";
import { SUGGESTED_QUESTIONS } from "../SuggestedQuestions.jsx";

const enc = new TextEncoder();
const frame = (obj) => `data: ${JSON.stringify(obj)}\n\n`;
const DONE = "data: [DONE]\n\n";
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** A controllable SSE response. Aborting the request errors the body, like fetch does. */
function mockStream() {
  let ctrl;
  const body = new ReadableStream({ start: (c) => (ctrl = c) });
  const s = {
    response: new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } }),
    push: async (text) => {
      try {
        ctrl.enqueue(enc.encode(text));
      } catch {
        /* already errored by an abort */
      }
      await tick();
    },
    token: (t) => s.push(frame({ token: t })),
    done: () => s.push(DONE),
    close: () => {
      try {
        ctrl.close();
      } catch {
        /* already closed */
      }
    },
    aborted: false,
    attach(signal) {
      signal?.addEventListener("abort", () => {
        s.aborted = true;
        try {
          ctrl.error(new DOMException("Aborted", "AbortError"));
        } catch {
          /* already closed */
        }
      });
      return s.response;
    },
  };
  return s;
}

let fetchMock;
beforeEach(() => {
  window.localStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function nextStream() {
  const s = mockStream();
  fetchMock.mockImplementationOnce((_url, init) => Promise.resolve(s.attach(init.signal)));
  return s;
}
const nextHttp = (status) =>
  fetchMock.mockImplementationOnce(() =>
    Promise.resolve(new Response(JSON.stringify({ detail: "x" }), { status })),
  );
const nextNetworkFailure = () =>
  fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("Failed to fetch")));
const requestMessages = (n) => JSON.parse(fetchMock.mock.calls[n][1].body).messages;

const profile = { name: "Test Person", headline: "Test headline" };
const composer = () => screen.getByRole("textbox", { name: "Ask about Gaurav" });
const assistants = () => screen.queryAllByTestId("assistant-message");
const users = () => screen.queryAllByTestId("user-message");

async function ask(user, text) {
  await user.click(composer());
  await user.type(composer(), text);
  await user.keyboard("{Enter}");
}

const seedHistory = (messages) => window.localStorage.setItem("cwg.history", JSON.stringify(messages));
const seedExchange = () =>
  seedHistory([
    { role: "user", content: "q" },
    { role: "assistant", content: "the answer" },
  ]);

describe("empty state", () => {
  it("renders the four suggested questions when history is empty", () => {
    render(<ChatWindow profile={profile} />);
    expect(SUGGESTED_QUESTIONS).toEqual([
      "Tell me about Gaurav",
      "What are his strongest projects?",
      "Which skills does he have for data analysis?",
      "Is he a fit for my job description?",
    ]);
    for (const q of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole("button", { name: q })).toBeTruthy();
    }
    expect(screen.getByTestId("core-orb")).toBeTruthy();
  });

  it("still shows the orb and all four questions when the profile has not loaded", () => {
    render(<ChatWindow profile={null} />);
    expect(screen.getByTestId("core-orb")).toBeTruthy();
    for (const q of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole("button", { name: q })).toBeTruthy();
    }
    expect(document.body.textContent).not.toMatch(/undefined|null/);
  });

  it("takes the name from the profile when it has loaded", () => {
    render(<ChatWindow profile={profile} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toContain("Test Person");
  });

  it("clicking a suggested question sends it", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await user.click(screen.getByRole("button", { name: "Tell me about Gaurav" }));
    expect(requestMessages(0)).toEqual([{ role: "user", content: "Tell me about Gaurav" }]);
    await act(() => s.done());
  });
});

describe("composer", () => {
  it("Enter sends and Shift+Enter inserts a newline", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await user.click(composer());
    await user.type(composer(), "line one{Shift>}{Enter}{/Shift}line two");
    expect(composer().value).toBe("line one\nline two");
    expect(fetchMock).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(requestMessages(0)).toEqual([{ role: "user", content: "line one\nline two" }]);
    expect(composer().value).toBe("");
    await act(() => s.done());
  });

  it("disables send when the input is empty or whitespace", async () => {
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    const send = () => screen.getByRole("button", { name: "Send" });
    expect(send().disabled).toBe(true);
    await user.type(composer(), "   ");
    expect(send().disabled).toBe(true);
    await user.keyboard("{Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
    await user.type(composer(), "hi");
    expect(send().disabled).toBe(false);
  });

  it("caps the input at the backend's per-message limit", () => {
    render(<ChatWindow profile={profile} />);
    expect(composer().maxLength).toBe(4000);
  });
});

describe("streaming", () => {
  it("shows the typing indicator while thinking and hides it on first token", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "Hello");
    expect(screen.getByTestId("typing-indicator")).toBeTruthy();
    expect(assistants()).toHaveLength(0);
    await act(() => s.token("Hi there"));
    await waitFor(() => expect(assistants()).toHaveLength(1));
    expect(screen.queryByTestId("typing-indicator")).toBeNull();
    await act(() => s.done());
  });

  it("renders streamed markdown lists as <li> elements", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "List things");
    await act(() => s.token("- a\n- b"));
    await waitFor(() => expect(within(assistants()[0]).getAllByRole("listitem")).toHaveLength(2));
    await act(() => s.done());
  });

  it("send morphs into stop while streaming and stop aborts", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
    await ask(user, "Hello");
    await act(() => s.token("partial"));
    const stop = await screen.findByRole("button", { name: "Stop" });
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    await user.click(stop);
    expect(s.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
    // Stopping is the visitor's choice: the partial text stays, unflagged.
    await waitFor(() => expect(assistants()[0].textContent).toContain("partial"));
    expect(screen.queryByTestId("incomplete-note")).toBeNull();
  });

  // Review Focus #2
  it("a second send while streaming does not interleave into one bubble", async () => {
    const s1 = nextStream();
    const s2 = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "first question");
    await act(() => s1.token("Partial one"));
    await waitFor(() => expect(assistants()).toHaveLength(1));

    await ask(user, "second question");
    expect(s1.aborted).toBe(true);
    await act(() => s2.token("Answer two"));
    await act(() => s2.done());

    await waitFor(() => expect(assistants()).toHaveLength(2));
    expect(users().map((u) => u.textContent)).toEqual(["first question", "second question"]);
    expect(assistants()[0].textContent).toContain("Partial one");
    expect(assistants()[0].textContent).not.toContain("Answer two");
    // That a late token from the aborted stream cannot land is proven in the
    // hook's own test (a read resolved after abort). With a mock body that
    // errors on abort, such an assertion here could not fail, so it is not
    // made. This test pins the UI: s1 aborted, two distinct bubbles, partial flagged.
    expect(assistants()[1].textContent).toContain("Answer two");
    expect(assistants()[1].textContent).not.toContain("Partial one");
    // The superseded answer never finished, and says so.
    expect(within(assistants()[0]).getByTestId("incomplete-note")).toBeTruthy();
    expect(within(assistants()[1]).queryByTestId("incomplete-note")).toBeNull();
  });
});

describe("incomplete answers", () => {
  it("marks a truncated answer visibly, keeps its text, and offers retry", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "Tell me");
    await act(() => s.token("Gaurav built a pipeline that"));
    await act(async () => {
      s.close(); // ends without [DONE]
      await tick(20);
    });
    const bubble = await waitFor(() => {
      const [b] = assistants();
      expect(b).toBeTruthy();
      return b;
    });
    expect(bubble.textContent).toContain("Gaurav built a pipeline that");
    expect(bubble.getAttribute("data-incomplete")).toBe("true");
    expect(within(bubble).getByTestId("incomplete-note").textContent).toMatch(/cut off/i);
    expect(screen.getByRole("alert").textContent).toMatch(/cut off/i);
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("does not mark a finished answer", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "Tell me");
    await act(() => s.token("Done."));
    await act(() => s.done());
    await waitFor(() => expect(assistants()).toHaveLength(1));
    expect(assistants()[0].getAttribute("data-incomplete")).toBeNull();
    expect(screen.queryByTestId("incomplete-note")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("marks a restored incomplete answer too", () => {
    seedHistory([
      { role: "user", content: "q" },
      { role: "assistant", content: "cut", incomplete: true },
    ]);
    render(<ChatWindow profile={profile} />);
    expect(within(assistants()[0]).getByTestId("incomplete-note")).toBeTruthy();
  });
});

describe("regenerate and retry never duplicate the user's turn", () => {
  it("regenerating a finished answer rewinds past the reply and its question", async () => {
    const s1 = nextStream();
    const s2 = nextStream();
    const s3 = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "q1");
    await act(() => s1.token("a1"));
    await act(() => s1.done());
    await ask(user, "q2");
    await act(() => s2.token("a2"));
    await act(() => s2.done());
    await screen.findByRole("button", { name: "Regenerate response" });

    await user.click(screen.getByRole("button", { name: "Regenerate response" }));
    expect(requestMessages(2)).toEqual([
      { role: "user", content: "q1" },
      { role: "assistant", content: "a1" },
      { role: "user", content: "q2" },
    ]);
    await act(() => s3.token("a2 again"));
    await act(() => s3.done());
    await waitFor(() => expect(assistants()[1].textContent).toContain("a2 again"));
    expect(users().map((u) => u.textContent)).toEqual(["q1", "q2"]);
    expect(assistants()).toHaveLength(2);
  });

  it("retrying after an HTTP failure does not produce two consecutive user turns", async () => {
    nextHttp(503);
    const s2 = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "only question");
    await screen.findByRole("alert");
    expect(users()).toHaveLength(1); // the question is kept after the failure

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(requestMessages(1)).toEqual([{ role: "user", content: "only question" }]);
    await act(() => s2.token("works now"));
    await act(() => s2.done());
    await waitFor(() => expect(assistants()).toHaveLength(1));
    expect(users()).toHaveLength(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("regenerating after an earlier HTTP failure does not leave consecutive user turns", async () => {
    // The failed turn keeps its user message: [q1, (no reply)], then q2 succeeds.
    nextHttp(429);
    const s2 = nextStream();
    const s3 = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "q1");
    await screen.findByRole("alert");
    await ask(user, "q2");
    await act(() => s2.token("a2"));
    await act(() => s2.done());
    await user.click(await screen.findByRole("button", { name: "Regenerate response" }));
    // History is [q1, q2] (two user turns already, from the failure); the
    // regenerate must rewind only q2's own turn and send q2 once.
    expect(requestMessages(2)).toEqual([
      { role: "user", content: "q1" },
      { role: "user", content: "q2" },
    ]);
    await act(() => s3.done());
  });

  it("retrying a truncated answer replaces the partial rather than stacking on it", async () => {
    const s1 = nextStream();
    const s2 = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "q");
    await act(() => s1.token("half an ans"));
    await act(async () => {
      s1.close();
      await tick(20);
    });
    await user.click(await screen.findByRole("button", { name: "Retry" }));
    expect(requestMessages(1)).toEqual([{ role: "user", content: "q" }]);
    await act(() => s2.token("whole answer"));
    await act(() => s2.done());
    await waitFor(() => expect(assistants()[0].textContent).toContain("whole answer"));
    expect(assistants()).toHaveLength(1);
    expect(assistants()[0].textContent).not.toContain("half an ans");
  });
});

describe("error states, by cause", () => {
  const cases = [
    [503, /not available|no language model/i],
    [429, /too many/i],
    [422, /4,000/],
    [413, /4,000/],
  ];
  for (const [status, pattern] of cases) {
    it(`renders a distinct state with retry for HTTP ${status}`, async () => {
      nextHttp(status);
      const user = userEvent.setup();
      render(<ChatWindow profile={profile} />);
      await ask(user, "hello");
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toMatch(pattern);
      expect(alert.textContent).not.toMatch(/oops|sorry|apolog/i);
      expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
    });
  }

  it("does not promise a retry time on 429", async () => {
    nextHttp(429);
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "hello");
    expect((await screen.findByRole("alert")).textContent).not.toMatch(/\d+\s*(s|sec|second|min)/i);
  });

  it("renders the network failure state (status 0)", async () => {
    nextNetworkFailure();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "hello");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/reach the server/i);
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("renders a stream error's own message", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "hello");
    await act(() => s.token("partial"));
    await act(() => s.push(frame({ error: "The AI service hit a problem." })));
    await act(() => s.done());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The AI service hit a problem.");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(assistants()[0].getAttribute("data-incomplete")).toBe("true");
  });
});

describe("message actions", () => {
  it("copy button shows a tick for 1.5s then reverts", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    seedExchange();
    render(<ChatWindow profile={profile} />);
    vi.useFakeTimers();
    const btn = () => screen.getByRole("button", { name: /^(Copy response|Copied)$/ });
    expect(btn().getAttribute("aria-label")).toBe("Copy response");
    await act(async () => {
      fireEvent.click(btn());
    });
    expect(writeText).toHaveBeenCalledWith("the answer");
    expect(btn().getAttribute("aria-label")).toBe("Copied");
    await act(async () => {
      vi.advanceTimersByTime(1499);
    });
    expect(btn().getAttribute("aria-label")).toBe("Copied");
    await act(async () => {
      vi.advanceTimersByTime(2);
    });
    expect(btn().getAttribute("aria-label")).toBe("Copy response");
  });

  it("does not show a tick when the clipboard write fails", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText: () => Promise.reject(new Error("denied")) },
    });
    seedExchange();
    render(<ChatWindow profile={profile} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy response" }));
    });
    expect(screen.getByRole("button", { name: "Copy response" })).toBeTruthy();
  });

  it("persists thumbs up/down and toggles it off", async () => {
    seedExchange();
    const user = userEvent.setup();
    const { unmount } = render(<ChatWindow profile={profile} />);
    const up = () => screen.getByRole("button", { name: "Good response" });
    expect(up().getAttribute("aria-pressed")).toBe("false");
    await user.click(up());
    expect(up().getAttribute("aria-pressed")).toBe("true");
    expect(Object.values(JSON.parse(window.localStorage.getItem("cwg.feedback")))).toEqual(["up"]);
    unmount();
    render(<ChatWindow profile={profile} />);
    expect(up().getAttribute("aria-pressed")).toBe("true");
    await user.click(up());
    expect(up().getAttribute("aria-pressed")).toBe("false");
    expect(JSON.parse(window.localStorage.getItem("cwg.feedback"))).toEqual({});
  });
});

describe("history and clearing", () => {
  it("restores saved history and saves new exchanges", async () => {
    seedHistory([
      { role: "user", content: "remembered question" },
      { role: "assistant", content: "remembered answer" },
    ]);
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    expect(users()[0].textContent).toBe("remembered question");
    await ask(user, "new one");
    await act(() => s.token("new answer"));
    await act(() => s.done());
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem("cwg.history"));
      expect(saved.map((m) => m.content)).toEqual([
        "remembered question",
        "remembered answer",
        "new one",
        "new answer",
      ]);
    });
  });

  it("clear chat asks for confirmation before wiping history", async () => {
    seedExchange();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await user.click(screen.getByRole("button", { name: "Clear chat" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeTruthy();
    // Nothing is wiped until confirmed.
    expect(users()).toHaveLength(1);
    expect(window.localStorage.getItem("cwg.history")).not.toBeNull();

    // Keyboard: focus lands inside, Escape dismisses and returns focus.
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Clear chat" }));
    expect(users()).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Clear chat" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(users()).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Clear chat" }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(users()).toHaveLength(0);
    expect(window.localStorage.getItem("cwg.history")).toBeNull();
    expect(screen.getByRole("button", { name: SUGGESTED_QUESTIONS[0] })).toBeTruthy();
  });
});

describe("scrolling", () => {
  it("pauses autoscroll when scrolled up and offers Jump to latest", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    const log = screen.getByRole("log");
    let top = 800;
    Object.defineProperty(log, "scrollHeight", { configurable: true, get: () => 1000 });
    Object.defineProperty(log, "clientHeight", { configurable: true, get: () => 200 });
    Object.defineProperty(log, "scrollTop", { configurable: true, get: () => top, set: (v) => (top = v) });
    fireEvent.scroll(log);
    expect(screen.queryByRole("button", { name: "Jump to latest" })).toBeNull();

    await ask(user, "hello");
    expect(top).toBe(1000); // pinned: follows the stream

    top = 0;
    fireEvent.scroll(log);
    const jump = await screen.findByRole("button", { name: "Jump to latest" });
    await act(() => s.token("more text arriving"));
    await waitFor(() => expect(assistants()).toHaveLength(1));
    expect(top).toBe(0); // paused: does not yank the reader back down

    await user.click(jump);
    expect(top).toBe(1000);
    expect(screen.queryByRole("button", { name: "Jump to latest" })).toBeNull();
    await act(() => s.done());
  });
});

describe("accessibility", () => {
  it("gives every icon button an accessible name", async () => {
    seedHistory([
      { role: "user", content: "q" },
      { role: "assistant", content: "a", incomplete: true },
    ]);
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await user.click(screen.getByRole("button", { name: "Clear chat" })); // dialog open too
    const all = screen.getAllByRole("button");
    expect(all.length).toBeGreaterThan(4);
    expect(screen.getAllByRole("button", { name: /./ })).toHaveLength(all.length);
  });

  it("names the composer 'Ask about Gaurav' and tags assistant bubbles for the e2e gate", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    expect(composer().tagName).toBe("TEXTAREA");
    await ask(user, "hi");
    await act(() => s.token("hello"));
    await waitFor(() => expect(screen.getAllByTestId("assistant-message")).toHaveLength(1));
    await act(() => s.done());
  });
});

describe("accessible names in every state", () => {
  const allNamed = () =>
    expect(screen.getAllByRole("button", { name: /./ })).toHaveLength(screen.getAllByRole("button").length);

  it("names Stop and Jump to latest while streaming", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    const log = screen.getByRole("log");
    Object.defineProperty(log, "scrollHeight", { configurable: true, get: () => 1000 });
    Object.defineProperty(log, "clientHeight", { configurable: true, get: () => 200 });
    Object.defineProperty(log, "scrollTop", { configurable: true, get: () => 0, set: () => {} });
    await ask(user, "hi");
    fireEvent.scroll(log);
    await act(() => s.token("x"));
    expect(await screen.findByRole("button", { name: "Stop" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Jump to latest" })).toBeTruthy();
    allNamed();
    await act(() => s.done());
  });

  it("names Retry in the error state", async () => {
    nextHttp(503);
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await ask(user, "hi");
    expect(await screen.findByRole("button", { name: "Retry" })).toBeTruthy();
    allNamed();
  });
});

describe("core orb state", () => {
  it("follows typing, sending, first token and completion", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    const seen = [];
    render(<ChatWindow profile={profile} onCoreStateChange={(c) => seen.push(c)} />);
    const state = () => screen.getAllByTestId("core-orb")[0].getAttribute("data-state");
    expect(state()).toBe("idle");
    await user.type(composer(), "hi");
    expect(state()).toBe("listening");
    await user.keyboard("{Enter}");
    expect(state()).toBe("thinking");
    await act(() => s.token("x"));
    await waitFor(() => expect(state()).toBe("speaking"));
    await act(() => s.done());
    await waitFor(() => expect(state()).toBe("idle"));
    expect(seen.at(-1)).toBe("idle");
  });

  it("a suggestion chip goes idle to thinking without typing", async () => {
    const s = nextStream();
    const user = userEvent.setup();
    render(<ChatWindow profile={profile} />);
    await user.click(screen.getByRole("button", { name: SUGGESTED_QUESTIONS[0] }));
    expect(screen.getAllByTestId("core-orb")[0].getAttribute("data-state")).toBe("thinking");
    await act(() => s.done());
  });
});

describe("markdown throttle", () => {
  // Faithful rAF: unique ids, and cancelAnimationFrame really cancels (a no-op
  // cancel would hide the StrictMode bug the test below guards against).
  let queue;
  let nextId;
  beforeEach(() => {
    queue = [];
    nextId = 1;
    vi.stubGlobal("requestAnimationFrame", (cb) => {
      const id = nextId++;
      queue.push({ id, cb });
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id) => {
      queue = queue.filter((f) => f.id !== id);
    });
  });
  const flush = () =>
    act(() => {
      const run = queue;
      queue = [];
      run.forEach((f) => f.cb(0));
    });

  it("coalesces updates into a frame, and the last chunk still lands without another render", async () => {
    const { rerender } = render(<MessageBubble message={{ role: "assistant", content: "Hello" }} streaming />);
    await flush();
    expect(screen.getByTestId("assistant-message").textContent).toContain("Hello");

    rerender(<MessageBubble message={{ role: "assistant", content: "Hello wor" }} streaming />);
    rerender(<MessageBubble message={{ role: "assistant", content: "Hello world" }} streaming />);
    // Throttled: nothing re-parsed until the frame fires.
    expect(screen.getByTestId("assistant-message").textContent).not.toContain("world");
    expect(queue).toHaveLength(1); // two updates, one frame
    await flush();
    // The trailing chunk, with no further render to rescue it.
    expect(screen.getByTestId("assistant-message").textContent).toContain("Hello world");
  });

  it("keeps following the stream under StrictMode's simulated unmount", async () => {
    const msg = (content) => (
      <StrictMode>
        <MessageBubble message={{ role: "assistant", content }} streaming />
      </StrictMode>
    );
    const { rerender } = render(msg("first"));
    await flush();
    expect(screen.getByTestId("assistant-message").textContent).toContain("first");
    rerender(msg("first and later"));
    await flush();
    expect(screen.getByTestId("assistant-message").textContent).toContain("later");
  });

  it("shows the full text the moment streaming ends, even if no frame ever fires", () => {
    const { rerender } = render(<MessageBubble message={{ role: "assistant", content: "Hello" }} streaming />);
    rerender(<MessageBubble message={{ role: "assistant", content: "Hello world, finally." }} streaming={false} />);
    expect(screen.getByTestId("assistant-message").textContent).toContain("Hello world, finally.");
  });
});
