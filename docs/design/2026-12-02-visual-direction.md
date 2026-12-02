# Visual direction — Chat with Gaurav

Decided 2026-12-02. Binding on every frontend task. Where the build prompt pins a value, the build prompt wins and this document records it; where it left an axis free, this document spends that freedom deliberately rather than defaulting.

## What this thing actually is

Not "a sci-fi chat UI" in the abstract. It is **an instrument for interrogating a verified record**. A recruiter arrives sceptical, asks questions, and watches claims corroborate themselves against a knowledge graph in real time. Nothing lights up when the AI declines to answer.

That reframing drives every decision below. The vernacular is telemetry and provenance — readouts, traces, verification — not spaceships. The chat surface is a quiet instrument panel. **All the boldness is spent in one place: the AI core and the verification pulse that travels from it to a graph node.** Everything else stays disciplined so that moment reads.

## Color

Six named values. Near-black navy ground and the cyan→violet→pink accent are fixed by the build prompt; the exact values are chosen here.

| Token | Hex | Role |
|---|---|---|
| `--ink` | `#070A14` | Page ground. Navy-biased near-black, not a tinted grey. |
| `--ink-raised` | `#0E1424` | Glass panel ground, under the blur. |
| `--paper` | `#E8ECF6` | Primary text. Deliberately not pure white — #FFF on near-black glares and halates. 17:1 on `--ink`. |
| `--haze` | `#8A97B8` | Secondary text, metadata, placeholder. **6.78:1** on `--ink` (measured during Task 8; this document originally claimed 7:1, which was an estimate, not a measurement). Clears 4.5:1 with room. |
| `--line` | `rgba(232,236,246,0.10)` | The 1px translucent panel border. |
| `--accent-gradient` | `linear-gradient(110deg, #3BE8F0, #7C5CFF 52%, #FF4FA3)` | Cyan → violet → hot pink. The single accent. (Named `--accent-gradient`, not `--accent`: the plan's Task 8 brief used that name first and consistency with the brief wins.) |

Match-panel semantics, from the build prompt's green/amber requirement:

| Token | Hex | Role |
|---|---|---|
| `--verify` | `#38E8A0` | Matched skills. |
| `--gap` | `#FFB84D` | Missing skills. |

Colour is never the only carrier of meaning: each match column keeps a text label, so the green/amber distinction survives colour blindness and greyscale printing.

### Light theme

This document originally specified no light palette, which was a gap — the build prompt requires a light mode. The values below were chosen during Task 8 and are **adopted as decided**. Dark remains the identity and the default; light applies when the OS prefers it unless `data-theme="dark"` is set, and `data-theme="light"` always forces it.

| Token | Light value | Note |
|---|---|---|
| `--ink` | `#F4F6FB` | Cool near-white. Deliberately **not** a warm cream — cream grounds are a strong generated-design tell. |
| `--ink-raised` | `#FFFFFF` | Panel ground. |
| `--paper` | `#0B1020` | Text. Navy-biased near-black, echoing the dark theme's ground. |
| `--haze` | `#4A5675` | Secondary text; clears 4.5:1 on `--ink`. |
| `--line` | `rgba(11,16,32,0.12)` | Panel border. |
| `--focus` | `#005F8A` | Darkened cyan, so the focus ring stays visible on white. |
| `--verify` | `#0A6B4A` | Darkened green. The dark-theme `#38E8A0` would fail contrast on white. |
| `--gap` | `#8A5200` | Darkened amber, same reason. |

Darkening the two semantic colours for light mode rather than reusing the dark-theme values is the right instinct: a mint green that reads well on near-black is unreadable on white, and the match panel is the one place where a misread colour changes a recruiter's conclusion.

**Where the gradient may appear, and nowhere else:** the Core orb, the send button, user message bubbles, the focus ring on the composer, the verification pulse, the fit-score ring, and the hero's primary "Start chatting" call to action (added during Task 12 — the build prompt specifies that button as glowing with a pulsing ring, and it is the one place on the landing view where the AI is being invited to act). Not on panels, not on headings, not as a background wash, not on hover states. A gradient used everywhere stops meaning anything; this one has to read as "the AI is doing something".

### Text on the gradient

This document originally named the places the gradient may appear without saying what colour text sits on it — a gap found during Task 8's review, since two of those places (user message bubbles and the send button) carry text.

`--on-accent: #070A14`, declared on `:root` only. It is **theme-invariant**: the gradient does not change between light and dark, so neither does the text on it.

The obvious choice fails. Measured against the three stops, `--paper` gives 1.27 on cyan, 3.68 on violet and 2.57 on pink; in light mode it gives 4.36 on violet. `--on-accent` gives 13.16 / 4.55 / 6.49, passing 4.5:1 at every stop in both themes.

Because text sits across the interpolation rather than on a stop, the composite is sampled at 10/25/50/75/90% along the gradient and must clear 4.5:1 at every sample. The violet region is the weak point. If a sample falls short, the violet stop is lightened by the smallest amount that brings every sample to 4.5 or above, keeping the hue recognisable — the measured final value is recorded in `tokens.css`.

## Type

Two families, clearly distinct, both variable so weight can animate as the build prompt requires.

- **Space Grotesk** — all UI, headings, body, chat. Chosen over Inter (the prompt offered either) because Inter is the default UI sans of the last five years and would make the page read as templated. Space Grotesk's wide apertures and slightly mechanical `a`/`g` suit an instrument.
- **JetBrains Mono** — tags, the boot terminal, and numeric readouts only. The build prompt pins this, and it is noted that mono-for-small-labels is a common generated-design tell; it is used here because the prompt specifies it and because the boot terminal genuinely is a terminal.

**Loading these fonts is Task 14's job** (moved from Task 12 during execution, so that all binary-asset work — fonts, favicon, Open Graph image — sits together in the polish task rather than splitting the shell task's focus; it is not needed for the streaming gate). Neither the plan nor this document originally assigned it, so Task 8 correctly named them in the token stack and left system fonts rendering as the fallback. Task 12 self-hosts both as variable `woff2` under `frontend/public/fonts/`, with `font-display: swap` and `@font-face` declarations carrying the real weight ranges. Self-hosted rather than fetched from a font CDN: it removes a third-party request from the critical path on a site whose whole first-impression problem is a cold backend, and the variable axis has to be present locally for the weight animation the build prompt asks for. The fallback stacks stay as Task 8 wrote them, so a failed font load degrades to system UI rather than to nothing.

Scale, from a 1.25 modular ratio on a 16px base: 12.8 / 16 / 20 / 25 / 31.25 / 39 / 48.8px. Body 16px at 1.6 line-height. Chat message measure capped at **68ch** — comfortably under 80, and chat is read in short bursts.

**Deliberately avoided**, as these are the strongest tells of a generated page:
- No all-caps labels anywhere, tracked-out or otherwise.
- No accenting a single word of the hero headline in a different colour or weight.
- No typographic eyebrow labels above sections.
- No `→` appended to button or link text.
- No middle-dot meta strings (`A · B · C`).
- No `01 / 02 / 03` markers. The timeline *is* a real sequence, so it earns ordinals — but it uses the actual years from `profile.json`, which carry information an index does not.

## Layout

Left-aligned throughout, including the hero. A centred hero with a big gradient headline is the default treatment and would undo the work above.

```
desktop >=1280                              chat view
+----------+-------------------------+----------------+
|  rail    |      conversation       |   right panel  |
|  96-240  |        (68ch)           |   graph | match|
|          |                         |                |
|  orb sm  |  [ai]  glass bubble     |   o---o        |
|  name    |        gradient underline|    \ /        |
|  links   |                         |     o  <- pulse|
|  actions |         user bubble [ ] |    / \         |
|          |                         |   o   o        |
|          |  +-------------------+  |                |
|          |  | composer   [send] |  |                |
+----------+-------------------------+----------------+

768-1279: right panel collapses to a tab strip above the composer
<768:     rail -> drawer, right panel -> bottom sheet, 16px gutters
```

Radii differentiate by role rather than one value on everything: panels `4px` (architectural, quiet), message bubbles `14px` with the tail corner at `4px` (asymmetric, so the two speakers differ in shape as well as colour), the orb circular, chips fully rounded. No uniform `rgba(0,0,0,.1)` card shadow anywhere — depth comes from the 1px `--line` border plus a faint inner top highlight, which is what makes glass read as glass.

Grain and scanlines sit at ≤3% opacity over the whole page, `pointer-events: none`, and are removed entirely under reduced-effects.

## Binding requirements for the knowledge graph

Found during Task 10's review, before the graph exists. Recorded here because the graph is the site's central honesty mechanic and each of these would quietly undermine it.

**1. Lit state must never latch across a stream.** The entity matcher treats end-of-text as a word boundary, which is correct for finished text and dangerous for growing text. Mid-stream, "…uses Java" matches `Java`; one token later the same text reads "JavaScript". A graph that lights a node and leaves it lit would therefore display `Java` as a claimed skill that the AI never claimed — a false credential, shown by the feature built to prevent false credentials. The same applies to `React` before ` Router` and `Node.js` before `x`.

Either re-derive the lit set from the full accumulated text on every render and never accumulate, or hold back a trailing run of word characters until a boundary arrives. Re-deriving is simpler and is the default choice; whichever is used, there must be a test that streams `Java` then `Script` and asserts `Java` is not lit at the end.

**2. Highlights are not indexed, so project nodes need their own text matching.** The matcher deliberately indexes names only, not the prose in `projects[].highlights` — indexing sentences would create entities that never match. The consequence is that `Kaggle`, `DeBERTa`, `BiLSTM` and `TF-IDF` appear nowhere in the index, even though they are in the profile and are the most distinctive things about one project. The graph should match a node's **full text** (name, tech, and highlights) to light that node, rather than relying only on `findEntities`. That keeps the no-hard-coded-facts rule intact: the text still comes from `/api/profile`.

**3. Under-lighting is the acceptable failure; over-lighting is not.** A nested match swallows its parts, so "Python programming" lights the coursework node and leaves the `Python` skill dark. That is the right direction to err in, and the graph should preserve it: a node that fails to light is a missed flourish, a node that lights wrongly is a lie.

**4. Scanning is the consumer's cost to manage.** Each `findEntities` call scans ~60 names across the whole text, which is fine once and O(n²) if repeated per token. The graph debounces or batches rather than re-scanning on every token.

**5. The index shape is the graph's to request.** `entries` is currently a flat, length-sorted list mixing canonical names with alias duplicates, and the five skill sub-groups collapse to one `"skill"` type. A force-directed graph wants nodes grouped — `{id, name, type, group}`. Changing it is a small, safe refactor and belongs with the graph work, not before it.

## Principles

1. **The instrument is quiet; the verification is loud.** If a visitor remembers one thing, it is a node lighting up as the AI names it.
2. **The gradient is earned, not applied.** See the whitelist above.
3. **Every number traces to `profile.json`.** No figure, date or link is authored in the frontend. A number with no source is a bug.
4. **Motion answers action.** The only motion a visitor did not trigger is the boot sequence (once per session) and the orb's idle breathing. No fade-and-slide-up on every section; no transition on every card hover.
5. **Nothing here may break the page.** Every effect is additive, independently removable, and gone under `prefers-reduced-motion` or the Reduce effects toggle.

## Copy

Sentence case everywhere. Active voice; a control says what happens, and keeps the same word through the flow — the button reads "Send", and "Match with this candidate" produces a panel headed "Match", not "Submit" producing "Success".

Failure states give direction, not mood, in the interface's voice: a cold backend reads **"Waking the server up. This takes about a minute on the free tier."** — not "Oops!". The empty chat is an invitation, carrying the build prompt's four suggested questions verbatim.

The AI's own refusal copy is fixed by the system prompt and is not the frontend's to reword.
