# Chat with Gaurav — Design

**Date:** 2026-12-02
**Author:** Gaurav Jha (requirements), Claude (design)
**Status:** awaiting approval

---

## 0. Source requirements — read this first

This design is a layer on top of Gaurav's original build prompt, which is committed beside it at **`docs/superpowers/specs/2026-12-02-build-prompt.md`**. That document is normative and the builder must read it. It supplies, verbatim and not repeated here:

- **The complete contents of `profile.json`.** The facts are given; none are to be invented. Fields that are `null` or empty (notably `experience: []` and the `not_provided` list) mean *unknown* — the AI must say it doesn't know them. The Pydantic `Candidate` model is derived from that JSON's shape, not designed independently.
- **The complete system prompt**, to be stored verbatim in `prompts.py` with `{{PROFILE_JSON}}` substituted at request time.
- **The specification of all 14 signature effects**, each described in enough detail to implement.
- **The eight acceptance checks** that gate "done".

Where this design and the build prompt disagree, **this design wins**, because it records decisions made after the build prompt was written. There are three such deviations, all in §5: the apex domain now belongs to this site, Cloudflare is dropped, and the model is no longer a Llama 3.x.

## 1. Intent and why

Recruiters skim resumes for seconds. The bet here is that an AI they can interrogate holds attention longer and answers the questions a resume can't anticipate ("does he know Spark?", "which project was hardest?", "is he a fit for this JD?").

The product is **a portfolio you talk to**, live at `https://gauravjha.tech`. A recruiter lands, sees a name and an invitation, asks questions, and gets streamed answers drawn strictly from one JSON file of verified facts.

The differentiator is **honesty made visible, not promised**. A live force-directed knowledge graph of everything in `profile.json` sits beside the chat. As the AI streams, every profile entity it names lights up and a pulse travels from the AI core to that node. Anything the AI says that is *not* in the profile lights nothing. The graph is a running audit of the model against its own source of truth, visible to the recruiter without explanation. That mechanic is the reason the site exists rather than being one more chat wrapper.

Secondary intent: the build itself is portfolio evidence. The repo, the architecture and the anti-hallucination design are things to discuss in an interview.

## 2. Goals

- A recruiter can ask free-form questions about Gaurav and get accurate, streamed answers, on a phone or a laptop.
- The AI never fabricates. Unknown means "I don't have that information about Gaurav" plus a pointer to his email or LinkedIn.
- The AI never implies employment. Gaurav is a student with project experience; `experience` is an empty list and must read that way.
- A recruiter can paste a job description and get a structured fit assessment: matched skills, missing skills, transferable strengths, a 0–100 score, a strong/moderate/weak verdict, and an interview yes/no with reasoning — every item traceable to the profile.
- The visual experience is memorable enough to be shared, and degrades to a fast, legible, accessible site when it can't run.
- The site stays up and free: Groq free tier, Vercel hobby, a free backend host.

## 3. Non-goals

- No resume PDF generation, download, or parsing.
- No contact form, no per-visitor analytics, no lead capture.
- No authentication, no accounts, no admin UI. `profile.json` is edited in the repo and redeployed.
- No server-side conversation storage. The backend is stateless.
- No multi-candidate support. This is one person's site.
- No RAG, vector store or embeddings. The profile is small enough to fit whole in the system prompt; retrieval would add failure modes and hallucination surface for no benefit.
- No internationalisation.

## 4. Anti-goals — what makes this a failure even if it works

- **The AI says one thing that isn't true.** A fabricated internship or an invented grade in front of a recruiter is worse than having no site. All design tension resolves toward refusing to answer.
- **It reads as a generic ChatGPT wrapper.** If the visual identity is a template with a chat box, the effort is wasted.
- **The effects break the site.** A blank canvas, a locked scroll, 8fps on a mid-range Android, or a recruiter who can't read the text is a total loss. Every effect is additive and independently removable.
- **It's slow or asleep when a recruiter arrives.** A 50-second cold start with no explanation reads as broken.
- **A secret leaks.** The Groq key in the frontend bundle or the repo ends the free tier and is a visible security failure in a portfolio.

## 5. Constraints

**Decided by Gaurav, in conversation:**

- `gauravjha.tech` (apex) belongs to the new portfolio. IITM BS Hub, which currently serves that apex from Vercel, moves to `hub.gauravjha.tech`, with a redirect from the old apex so anything already shared keeps working.
- Cloudflare is **not** used. Nameservers stay at name.com. The build prompt's Cloudflare steps (proxy, Full-strict SSL, edge rate limiting) are dropped. Rationale: the prompt contradicted itself — proxied orange cloud in step 2, DNS-only in step 6 — and Cloudflare proxying is exactly what buffers Server-Sent Events into a single lump. Removing it removes the failure mode. The loss is Cloudflare's edge rate-limit rule, which the backend's own per-IP limiter covers.
- Build order follows **Approach B** (see §6).

**Environmental:**

- **No account access.** Claude cannot sign into Vercel, Render or name.com. Everything up to and including config files (`vercel.json`, `render.yaml`, `.env.example`) and exact click-by-click instructions is Claude's; the account steps are Gaurav's. Handoff points are marked explicitly in §7.6.
- **A Groq API key is needed** in `backend/.env` (never committed) before any AI acceptance test can run. It is also needed to confirm which model IDs are live.
- **The model is GPT-OSS, not Llama — a deviation from the build prompt.** Groq's own documentation is self-contradictory as of 2026-12-02: the models page still lists `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` as production, while the deprecations page gives both a shutdown date of 08/16/26, which has passed. The only production text models not contradicted are `openai/gpt-oss-120b` and `openai/gpt-oss-20b`. So the build prompt's "a Llama 3.x model" is treated as no longer available.

  **Decision:** `GROQ_MODEL` defaults to `openai/gpt-oss-20b` (fast, cheap, good enough at a grounded-extraction task where temperature is 0.2 and the facts are supplied), with `openai/gpt-oss-120b` as the drop-in quality upgrade if answers read thin. No model name is hard-coded anywhere but that one default. The value is confirmed against `https://api.groq.com/openai/v1/models` with Gaurav's key at the start of stage 1; if the Llama IDs turn out to still be live, they remain usable by changing one environment variable.

  Groq's docs do **not** state `response_format: json_object` support for either GPT-OSS model, so for `/api/match` the strict-prompt-plus-Pydantic-validation path in §7.7 is the **primary** implementation, not a fallback. JSON mode is attempted once and the code must work correctly when it is unsupported.

- **No free-tier guarantee is documented.** Groq's pages state rate limits for the Developer plan and say the 2025–26 deprecations apply to free and developer tiers, but never list which models a free account may call. This is only resolvable with a real key, so stage 1 is built against a stubbed Groq client and the key blocks nothing except model confirmation and the AI acceptance tests.
- **Free-tier cold starts.** A free backend sleeps after inactivity and can take ~50s to wake. The frontend calls `/health` on page load and shows a "waking up the server" state; a free uptime monitor pings `/health` every 10 minutes to keep it warm.
- **Initial JS under 200 KB gzipped**, excluding lazy WebGL chunks. This is tight against the requested library list (see §7.4) and forces nearly all of it to be dynamically imported.
- `profile.json` is the single source of truth. No number, date, link or skill is hard-coded in the frontend; everything renders from `/api/profile`.

## 6. Approaches considered

**A. Stage-gated, straight down the build prompt.** Backend → chat UI → effects → deploy. Simplest to follow. Rejected because the effects stage is one indivisible block of 14 effects including shader work and a raymarched orb; if it gets messy there is no shareable URL at all, and the riskiest integration (SSE through a real host) stays unproven until the end.

**B. Deployable core first, effects layered on. — CHOSEN.** Backend + streaming chat + match panel + a restrained visual shell (CSS gradient background, CSS-only orb, real typography, theme toggle) ships and deploys first. Streaming is proven through the real host and real domain. Then the WebGL/GSAP layer is added effect by effect, each gated behind the "Reduce effects" toggle and FPS fallback.

Chosen because the performance guardrails already require every effect to be independently disableable with a static-gradient fallback — so core-first is the architecture the requirements demand, not a shortcut. It also proves SSE buffering, cold starts and CORS before 14 effects can mask them, and yields a resume-ready URL at the end of stage 1. Cost: two passes over the frontend shell.

**All 14 signature effects are still built.** B changes ordering and fallback architecture, not scope.

### 6.1 Stages and their gates

| Stage | Contains | Gate to leave it |
|---|---|---|
| **1. Core** | Backend (all four endpoints, SSE, limits, Pydantic), restrained frontend shell, chat with streaming, match panel, theme toggle, `localStorage` history | Backend pytest suite green; frontend Vitest suite green; streaming works against a local backend |
| **2. Live** | Deploy backend + frontend, DNS, CORS, domain move | **The Playwright incremental-delivery smoke test passes against the real `https://gauravjha.tech`.** Text must arrive progressively, not in one lump |
| **3. Effects** | One written architecture plan for the hard visuals, then all 14 effects, the core state machine, degradation ladder | Bundle measured under 200 KB gz initial; effects verified at 360/768/1280px; reduced-motion and Reduce-effects toggle verified |
| **4. Polish** | Favicon, OG image, Lighthouse pass, README with screenshots, acceptance tests | All eight acceptance checks from the build prompt pass |

**Stage 2's gate is hard.** No effects work begins until streaming is proven incremental on the live domain, because proving that is the entire reason Approach B was chosen over A. If the gate fails, the fix is a deployment or header problem and it is fixed before anything else is added.

Stage 2 contains Gaurav's manual account steps (§7.6) and will block on them. Stage 1 does not block on anything external, including the Groq key.

**C. Effects spike first.** Throwaway Vite app to prove shader background, orb state machine and graph matching, then build the real site around what survives. De-risks the hardest visuals earliest. Rejected: work is thrown away and the site stays undemo-able longest. The architecture-plan step in stage 3 captures most of C's de-risking without the throwaway.

## 7. The design

### 7.1 Shape

Monorepo. `backend/` (FastAPI on a free host at `api.gauravjha.tech`), `frontend/` (React + Vite on Vercel at `gauravjha.tech`). The backend is stateless; the client sends full conversation history each turn, which is what makes "which one was hardest?" work while keeping free-tier hosting trivial.

```
Browser ──fetch(SSE)──> FastAPI ──stream──> Groq
   │                       │
   └── GET /api/profile ───┘ (profile.json, loaded + validated at startup)
```

### 7.2 Backend

Files: `main.py`, `models.py`, `prompts.py`, `data/profile.json`, `requirements.txt`, `.env.example`, `tests/`.

| Endpoint | Behaviour |
|---|---|
| `GET /health` | `{"status":"ok"}`. Host health check + frontend wake-up probe. |
| `GET /api/profile` | Public profile for the side panel, graph, timeline and suggested questions. |
| `POST /api/chat` | `{messages:[{role,content}], job_description?}` → SSE stream. |
| `POST /api/match` | `{job_description}` → `MatchResult` JSON. |

- `profile.json` is loaded once at startup and validated against a Pydantic `Candidate` model. An invalid profile **fails fast** with a clear error, so a bad edit can never serve wrong data.
- Message assembly: system prompt with `{{PROFILE_JSON}}` substituted, then the last 20 turns of client history, then the new question. A job description, when present, is injected inside `<job_description>` tags in the system message.
- Streaming: Groq chat completions with `stream=true`, each token forwarded as `data: {"token":"..."}`, terminated by `data: [DONE]`. Groq failures and rate limits emit an `error` event rather than crashing the stream.
- Response headers `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`, plus a `: ping` comment every 15s. Retained even without Cloudflare, because the host's own proxy buffers too.
- Limits: per-IP rate limit (20 req/min), 4,000-char cap on user messages, 8,000 on a job description.
- CORS restricted to `https://gauravjha.tech`, `https://www.gauravjha.tech`, `http://localhost:5173`, via `ALLOWED_ORIGINS`.
- Temperature 0.2 for chat, 0 for matching.
- `MatchResult`: `fit_score` (0–100), `verdict` (strong|moderate|weak), `matched_skills`, `missing_skills`, `strengths`, `interview_recommendation` (yes|no), `reasoning`.

The system prompt is stored verbatim as written in the build prompt, in `prompts.py`. Its rules — source of truth, honesty, style, JD matching — are the anti-hallucination design and are not to be softened.

### 7.3 The honesty mechanic

Client-side, from `/api/profile`, build an index of every entity name in the profile (skills, project names, technologies, institutions, certifications, coursework) plus a small alias map (e.g. `JS` → JavaScript). As tokens arrive, match the accumulated text case-insensitively on word boundaries, **longest match first** so "React Router" is not consumed by "React". Each match lights its graph node and fires a pulse from the core.

This is a display of grounding, not a guarantee of it — the guarantee is the system prompt. The graph's value is that a recruiter watching it sees claims corroborate themselves in real time, and sees nothing light up when the AI declines.

### 7.4 Frontend

React + Vite, JavaScript, plain CSS with custom properties for theming. Dark-first with a light mode. Near-black navy ground, one cyan→violet→hot pink gradient used sparingly for the AI core, key buttons and highlights. Glass panels, faint grain and scanlines. Space Grotesk / Inter for UI, JetBrains Mono for tags and the boot terminal, variable so weight can animate.

**One living AI core.** A single state machine — `idle`, `listening`, `thinking`, `speaking` — in `src/state/coreState.js` drives the orb, the background shader, particles, sound and the graph together, so the whole page reacts to the conversation at once. Every effect subscribes to this; nothing animates on its own timeline.

**Bundle budget.** React + ReactDOM (~45 KB gz) and the chat path are the only things in the initial chunk. Framer Motion is imported via `LazyMotion` + the `m` component rather than the full `motion` bundle. Three.js (~150 KB gz), GSAP + ScrollTrigger, Lenis, `react-force-graph-2d` (pulls d3-force) and `canvas-confetti` are **all** dynamically imported after first paint. A CSS gradient renders until the WebGL chunk is ready. This is the binding constraint on the 200 KB budget; a builder adding a library to the initial chunk must re-measure.

**Degradation ladder**, in order: full effects → DPR capped (1.5 mobile, 2 desktop) → particles cut 60% when FPS < 40 for 2s → shaders replaced by static gradient if still low → static gradient immediately when WebGL is absent. `prefers-reduced-motion` and a visible "Reduce effects" header toggle both jump straight to simple fades, disabling boot sequence, glitch, custom cursor, parallax, particles and tilt. Touch devices drop the custom cursor and gravity well and use fewer particles. Only `transform`, `opacity` and shader uniforms are animated; rendering pauses when the tab is hidden.

**Screens.** Landing hero: boot reveal, core orb, decoding name, typewriter line, pulsing "Start chatting", staggered suggestion chips. Chat view: desktop has a slim left sidebar (profile card, quick links, conversation actions), the central chat window, and a collapsible right panel tabbed between knowledge graph and JD matching; on mobile the sidebar becomes a drawer and the right panel a bottom sheet. Below the hero, a pinned horizontal timeline (Education, Projects, Certifications) with parallax, a self-drawing SVG line and count-up numbers — all values from `/api/profile`.

**Chat behaviour.** Messages spring in (~300ms). User bubbles carry the accent gradient; AI bubbles are glass with a small core orb avatar. Before the first token: three-dot wave plus shimmering skeleton while the orb sits in `thinking`. Markdown renders as it streams, with a blinking cursor; re-parsing is throttled to about one frame to avoid thrash. Auto-scroll follows the stream but pauses when the user scrolls up, then offers a bouncing "Jump to latest". Input is an auto-growing textarea, Enter sends, Shift+Enter newlines, animated gradient border on focus; the send button morphs into stop while streaming and an `AbortController` cancels. Empty state shows the orb, a greeting and four suggested questions. On hover, each AI message offers copy (tick for 1.5s), regenerate, and thumbs up/down stored locally. History persists in `localStorage`; "Clear chat" confirms, then messages dissolve into particles.

**Match panel.** Textarea with character counter and a "Match with this candidate" button. On submit, keywords highlight and fly into three columns — matched (green), missing (amber), strengths — then a ring fills to `fit_score` with slight overshoot, a verdict badge appears, and the interview recommendation shows as a clear yes/no with reasoning. "Discuss this match in chat" carries the job description into subsequent questions.

**All 14 signature effects** from the build prompt are in scope as specified there: boot sequence, WebGL living background with profile-entity particle constellation and cursor gravity well, the core orb, decoding hero text, liquid magnetic cursor, skills galaxy, live knowledge graph, streaming text blur-in, View-Transitions theme reveal and iris wipes, scroll storytelling, holographic project cards, Ctrl/Cmd+K command palette, easter eggs (`/matrix`, Konami, `/party`, console message), and optional muted-by-default sound.

**Components.** `src/components/` holds `BootSequence`, `CoreOrb`, `WebGLBackground`, `Hero`, `DecodeText`, `MagneticCursor`, `SkillsGalaxy`, `KnowledgeGraph`, `Timeline`, `ProjectCard`, `CommandPalette`, `ChatWindow`, `MessageBubble`, `ChatInput`, `TypingIndicator`, `SuggestedQuestions`, `Sidebar`, `MatchPanel`, `ThemeToggle`, `EffectsToggle`. Plus `src/state/coreState.js`, `src/hooks/useChatStream.js` (fetch + `ReadableStream` reader parsing SSE), `src/api.js`, `src/styles/`. Backend URL from `VITE_API_URL`.

### 7.5 Testing

Backend, pytest: profile loads and validates; an invalid profile fails startup; SSE framing (token events then `[DONE]`); a Groq failure produces an `error` event, not a 500; the rate limiter trips at the 21st request; length caps reject oversized input; CORS allows the three origins and rejects others; `MatchResult` rejects out-of-range scores and bad verdicts. Groq is stubbed — no test spends quota.

Frontend, Vitest + React Testing Library: `useChatStream` parses chunked SSE including a token split across chunk boundaries, handles `[DONE]`, surfaces `error`, and aborts cleanly; the entity matcher resolves longest-match-first and is case-insensitive; the core state machine makes only legal transitions; chat history round-trips through `localStorage`.

One Playwright smoke test against the deployed core: load, send a question, assert text arrives incrementally rather than in one lump. This is the test that catches proxy buffering, and it is the gate on stage 2.

The eight acceptance checks in the build prompt are run against the live site at the end, by a subagent reporting only failures.

### 7.6 Deployment

1. Backend to Render (free): build `pip install -r requirements.txt`, start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Render chosen over Koyeb as the better-trodden path with a stable free tier; nothing in the code depends on the choice. **Gaurav's step:** create the service, set `GROQ_API_KEY`, `GROQ_MODEL`, `ALLOWED_ORIGINS`, add `api.gauravjha.tech` as a custom domain.
2. **Gaurav's step:** at name.com, CNAME `api` → the Render hostname.
3. Frontend to Vercel with `VITE_API_URL=https://api.gauravjha.tech`. **Gaurav's step:** point the `gauravjha.tech` Vercel project at this repo (or create a new project and move the domain), add apex and `www`, redirect `www` → apex.
4. **Gaurav's step:** move IITM BS Hub to `hub.gauravjha.tech` and add the redirect from the old apex.
5. **Gaurav's step:** free uptime monitor hitting `https://api.gauravjha.tech/health` every 10 minutes.
6. Streaming verified on a phone and a laptop — word by word, not all at once.

Repo: `.gitignore` excludes `.env`; `.env.example` carries placeholders. README covers pitch, live link, architecture diagram, stack, local setup, environment variables, the honesty design, and 4–6 screenshots or a GIF.

### 7.7 Calls Claude made (not Gaurav's decisions)

- Render over Koyeb for the backend host.
- In-process per-IP sliding-window rate limiter rather than Redis — the free tier has no Redis, and the limiter resetting on cold start is acceptable for a single instance. Documented as such.
- Startup logs a warning if `GROQ_MODEL` is absent from Groq's live model list, but does not fail — `/health` and `/api/profile` keep serving so the site degrades to a readable portfolio rather than going dark.
- `/api/match` requests JSON output from Groq where the chosen model supports `response_format: json_object`; otherwise strict prompting plus Pydantic validation with one retry on a parse failure.
- Framer Motion via `LazyMotion`/`m` to protect the bundle budget.
- Markdown re-parse throttled to roughly one frame during streaming.
- Playwright kept to a single incremental-delivery smoke test rather than a broad E2E suite.
- Python 3.11 and Node 20, both being the current stable targets on Render and Vercel.
- UI sounds are **generated** with the WebAudio API (short envelopes on an oscillator), not sourced audio files — avoids licensing questions and keeps them out of the bundle entirely.
- Thumbs up/down stays in `localStorage` with no destination, consistent with the no-analytics non-goal. It exists so a visitor feels heard, not to collect data.
- Once "Discuss this match in chat" is used, the job description is sent with each subsequent `/api/chat` call for the rest of that conversation, inside `<job_description>` tags in the system message. It is subject to the 8,000-character JD cap, which is independent of the 4,000-character per-message cap.
- **Effect cut policy:** no effect is dropped for being slow. The degradation ladder is a runtime concern, so a weak device disables effects rather than the build omitting them, and the only build-time hard limit is the 200 KB initial chunk, which lazy-loading satisfies. If a specific effect nonetheless proves genuinely untenable, it is raised with Gaurav rather than silently cut.
- The IITM BS Hub repo and its Vercel project are **not touched** by this work. Moving it to `hub.gauravjha.tech` is Gaurav's manual step and is listed only so the apex handover doesn't break a live site.
- Final acceptance passes when all eight checks in the build prompt pass; the subagent that runs them reports only failures.

## 8. Left to the builder

Shader math and noise parameters for the background; the orb's exact metaball/raymarch implementation; specific easing curves, durations and GSAP timeline structure beyond the stated targets; force-graph physics tuning; particle counts per tier; CSS custom-property names and file organisation within `src/styles/`; component-internal structure and prop shapes; the alias list's exact contents; sound asset choice; favicon and OG image artwork; README screenshot selection.

Anything that would change a number, date, link or claim shown to a recruiter is **not** the builder's call — it comes from `profile.json`.
