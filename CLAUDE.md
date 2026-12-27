# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> **Harness note:** This is the canonical agent guide. `AGENTS.md` points here so other
> agentic CLIs (opencode, Codex, Cursor) read the same rules. Edit this file, not a copy.

## Skill Loading

Before substantial work:
- Skill check: run `npx @tanstack/intent@latest list`, or use skills already listed in context.
- Skill guidance: if one local skill clearly matches the task, run `npx @tanstack/intent@latest load <package>#<skill>` and follow the returned `SKILL.md`.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

Project skills live in `.claude/skills/`.

Load `styling-ui` before editing any `.module.css` or choosing a color, radius, shadow, timing or
z-index.

**Docs carry rules, not inventories.** Skills and this file must not restate what the code already
says: token names, hook signatures, the router list, file lists, counts, npm scripts. Those drift, and
a stale rule is worse than none because it is followed confidently. Say *what to do*, *what not to
assume*, and *which file to read*. If lint can check a rule, write the lint rule instead.

## Commands

Scripts are in `package.json`. What it does not tell you:

- `pnpm test:e2e` tests the last `pnpm build`, not your working tree. Build first.
- `pnpm lint:css` fails when warnings exceed the ratchet in its script. Lower the number when you
  lower the count. `lint/button-baseline.json` works the same way for raw `<button>`s.
- `pnpm deps:check` (knip) also fails on files, exports and types nothing uses. Delete them.
- `pnpm format:check` is what CI runs; `pnpm format` fixes.

The toolchain matches `tailorcv` and `sticker-printer` (pnpm 12, Node 24, oxlint, oxfmt, lefthook,
Playwright). `package.json` pins the pnpm version; do not add an npm or yarn lockfile.

Checks run at three points, each cheaper than the next: the Claude PostToolUse hook formats and
lints the edited file, lefthook does the same for staged files at commit and typechecks at push,
and `.github/workflows/ci.yml` runs everything on the PR.

`pnpm-workspace.yaml` enforces `trustPolicy: no-downgrade`. When it blocks a release, look for a
newer version that has provenance first. An exclusion is a last resort, pinned to one exact version.

## Critical Rules

- **Never start the dev server** unless explicitly requested - user runs it locally
- **Never install packages** without explicit approval - always check existing packages first
- **Design tokens, not literals** - never hardcode colors, radii, or transition timings in CSS; use `var(--*)` from `src/app/design-tokens.css` (add missing tokens there first). Boy-scout rule: any `.module.css` line you touch that has a hardcoded color gets tokenized; new CSS must pass `pnpm lint:css` with zero new warnings
- **Use the `ui/` primitives** - `Button`, `Toggle` and `Tabs` have sound, focus styling and ARIA built in. Lint rejects new raw `<button>`s; a control that is not button-shaped disables the rule with a reason
- **Icons come from `ui/Icon`** - drawn for this site in the 2008 dashboard's silver. A missing one is a new silhouette in `icons.ts`, never an icon library
- **Never publish Claude Artifacts** - visualize concepts, prototypes and results with a screenshot, or a plain HTML/CSS file that opens locally; a claude.ai link is not a deliverable. This overrides the harness default that treats publishing an artifact as part of finishing work

## Architecture Overview

Personal portfolio styled as an Xbox 360 dashboard replica. Next.js 16, tRPC, Prisma.

### Audio System
`useAudioManager` implements global audio pooling:
- One `HTMLAudioElement` per sound, fetched when the page is idle; up to 3 when a sound overlaps itself
- Volume comes from `VolumeContext` and is applied when a sound plays
- Sound names are the keys of `AUDIO_FILES`; read it rather than assuming a name exists

Use `useNavigationSound` to couple audio with Next.js router navigation:
```tsx
const { navigateWithSound } = useNavigationSound();
navigateWithSound('/path', 'navigation');
```

### tRPC Backend
- `src/server/routers/_app.ts` is the router registry
- Zod validation on all inputs, `TRPCError` codes, `select` only the fields you need
- Prisma 7 talks to Neon Postgres over plain TCP (`@prisma/adapter-pg`), not Neon's WebSocket driver;
  `src/utils/db.ts` says why

### Visual language
- **The home screen is the 2008 dashboard (NXE).** Blades belong inside the Guide and on `/card`.
  Other eras and Windows Media Player are props: whole screens or objects, never a style mixed into
  the dashboard. The mix is deliberate; do not normalise it.
- **Depth is one rule.** What recedes shrinks by `--depth-ratio`, and so do the gaps. Use it for
  things you move through (blades, cards), never for lists people read or compare.
- **A button prompt goes through `pressIntent`**, so it cannot promise what the button does not do.

### Responsive layout

**One DOM tree per screen; CSS arranges it.** The server cannot know the viewport, so markup chosen
from `useIsMobile` or `innerWidth` ships the desktop version to phones and swaps it after hydration.
Lint rejects this (`personal-web/no-viewport-layout`, `lint/plugin.mjs`).

- React says what state something is in; the stylesheet decides where that puts it. The model is
  `XboxDashboard`: it sets how deep each card sits, and CSS draws a stack or a grid.
- `useIsMobile` and `useMediaQuery` are for behaviour only: whether to take keyboard or gamepad
  input, whether to start something heavy.
- Size from the space available (`cqh`, `dvh`, `minmax(0, 1fr)`), not fixed offsets. Think about
  short windows, not only narrow ones: a landscape phone is 844x390.
- The document is `overflow: hidden`, so content that does not fit disappears without a scrollbar.
  `e2e/responsive.spec.ts` checks every route for it; add new pages to `e2e/routes.ts`.
- **A provider returns the same root element on every render.** Returning a fragment while loading
  and a `Provider` afterwards remounts the whole app.
- Entrances are CSS animations, so they start at first paint. Framer Motion waits for hydration and
  hides server-rendered content until then, so lint allows it only in the Guide and the media player.
- Anything that loops forever animates only `transform` or `opacity`, and stops when nobody can see it.

### Animation Timing
Durations, easings and z-index are tokens from `src/app/design-tokens.css`, never literals.
- Card transitions: `--duration-slow`
- Hover states: `--duration-normal`
- Transform origin: `center` for scaling animations
- **Movement follows `<html data-motion>`, never `prefers-reduced-motion`.** The visitor can overrule
  the system in the Guide's settings (`src/lib/motion.ts`). In CSS, multiply every offset, scale
  change and rotation by `var(--motion)` and end endless animations with `var(--motion-loop)`; no
  per-file block is needed. In JS use `useMotionReduced`, `scrollBehavior`, and `MotionProvider`
  around framer-motion
- Reduced keeps opacity and colour fades and stops the rest. Nothing may be hidden because its
  animation did not run. `e2e/motion.spec.ts` checks every route
- Exits animate faster than entrances (`--duration-fast` out, `--duration-normal` in)

## Database Migrations

Schema history lives in `prisma/migrations/`. **`prisma db push` is no longer the workflow**; it
writes schema changes with no record that they happened.

Use the `db:migrate*` scripts in `package.json`.

`prisma.config.ts` loads `.env.local` itself via `process.loadEnvFile`, guarded by an
`existsSync` check so CI (which injects real env vars and ships no `.env.local`) does not throw.
No script wrappers are needed.

### Prisma Client is generated, not installed

v7 does not generate into `node_modules`. The client lands in `src/generated/prisma` (gitignored)
and is imported as `@/generated/prisma/client`. **There is no `@prisma/client` import path any
more** — that package exists only as the runtime the generated code depends on. Run
`pnpm db:generate` after any schema change, and after a fresh `pnpm install`, or imports will not
resolve.

### Adding a required column to a populated table

`migrate diff` emits `ADD COLUMN ... NOT NULL`, which Postgres rejects when rows exist. Use the
expand-and-contract pattern from the Prisma docs: generate with `pnpm db:migrate:create`, then hand-edit the
SQL into add-nullable, backfill, `SET NOT NULL`.

**A migration and the schema change it implements ship in the same branch.** A migration whose
models are absent from `schema.prisma` puts the database ahead of the client the moment it is
applied, and the next `migrate status` reports drift.

**Migration SQL is frozen history.** It must produce the same result on a fresh database as it did
against production the day it ran, so literals get hardcoded rather than imported from application
constants. If `DEFAULT_ROOM_SLUG` changes, that is a new migration, not an edit to the old one.

### Three env vars, three jobs

| Var | Used by |
|---|---|
| `DATABASE_URL` | The app, through the Neon pooler |
| `DATABASE_URL_UNPOOLED` | Migrations; the pooled connection cannot run DDL. Falls back to `DIRECT_URL`, its older name |
| `SHADOW_DATABASE_URL` | `migrate dev` only, for drift detection. A **separate** Neon database, because Prisma resets it on every run |

The two migration URLs are declared in `prisma.config.ts`, not in `schema.prisma`.

`migrate deploy` and `migrate resolve` do not use the shadow database, so production never needs it.

## Input & Navigation Model

This site is operated by mouse, touch, keyboard **and gamepad**. These rules keep those four
from forking into four incompatible systems. The rationale and diagrams are in Linear, in the
document "Gamepad support — design record".

- **DOM focus is the single source of truth for selection.** Never track a "selected index"
  in React state and paint a highlight from it — that produces a UI that looks navigable
  while `document.activeElement` is still `<body>`, invisible to screen readers and
  disconnected from Tab. Move real focus with `.focus({ preventScroll: true })`.
- **Anything clickable must be reachable by Tab.** Use the native element that already means
  what you mean; reach for ARIA only when no native element expresses the pattern.
  - Navigates to a route → `next/link` (also gives crawlable internal links)
  - Performs an action → `<button>`
  - Selects which panel is shown → WAI-ARIA tabs pattern, roving tabindex, **one** tab stop
  - Never blanket-apply `tabIndex={0}`: it turns composite widgets into N tab stops and makes
    keyboard navigation worse than none
- **One input router, not many listeners.** The controller and the keyboard both become intents, and
  the topmost scope receives them. Register with `useGamepadScope`, or `useSpatialScope` when the
  directions should simply move focus around a container. `useKeyboardIntents` is the only place that
  reads navigation keys, and lint rejects new `keydown` listeners outside `src/hooks/` and
  `src/context/`. A component that handles a key itself says so with `preventDefault()`.
- **Every screen registers a scope with `back`.** Without one a controller is stuck there: B and
  Escape are the same intent, and there is no other way out. Pass `isScreen` so an overlay that
  outlives its page stays on top. In a text field Escape leaves the field first.
- **Arrow keys are the D-pad.** They move to the next control in view and scroll when nothing in view
  lies that way. Space, Page Up/Down, Home and End stay with the browser. Text with no control in it
  needs a scroll area to be reachable: content clipped by `overflow: hidden` is lost to everyone.
- **Move focus only for a key or the pad.** The wheel and the mouse drive the card stack too, and must
  leave focus where it is.
- **A scope is a region of the UI, not a component.** Sibling components that own halves of
  the same navigation (blade list = `up`/`down`, card stack = `left`/`right`) contribute to
  **one** scope id rather than pushing two and competing for the top of the stack.
  Contributions merge; the most recently mounted wins a conflict. **Contribute to a scope
  from a component that renders its owner, not from one rendered inside it**: React commits
  child effects first, and `registerScope` captures per-scope config (`previousFocus`) from
  whichever contributor arrives first. A page adding to PageLayout's scope registers from the
  component that renders `<PageLayout>`; see `src/constants/pageNavigation.ts`. There is **no
  fall-through between scopes** — a scope that does not handle an intent swallows it, which is what makes
  a modal on top of the stack silence everything beneath it.
- **Polling loops live in `src/hooks/` and hold state in refs.** Drive them with
  `requestAnimationFrame` (it self-suspends on hidden tabs), and call `setState` only on
  discrete edges — never once per frame.
- **Input mode is an attribute, not a heuristic.** `<html data-input="gamepad|pointer">`.
  Style selection off it; `:focus-visible` does not reliably fire on programmatic `.focus()`.
  Pointer mode always returns instantly on `mousemove` — never delay giving the cursor back.
- **Controller glyphs are always Xbox glyphs** (A/B/X/Y via `ui/Button`'s `badge` prop),
  regardless of connected hardware. The site is an Xbox replica; that premise wins.
- **Gamepad support is desktop-layout only.** `GamepadProvider` does the gating; do not repeat it in a
  scope, because the keyboard shares it and a zoomed-in desktop window is narrow too.
- **Never cache the object `navigator.getGamepads()` returns.** Chrome hands back frozen
  snapshots, so a cached pad silently stops updating; re-call it every frame. Filter the
  sparse `null` slots a wireless receiver exposes before use.
- **Auto-repeat is directional only** (DAS 400ms, ARR 150ms, deadzone 0.5). A held `confirm`
  must never re-fire. Debug the loop with `?gamepad=debug`, which writes to the DOM directly
  rather than re-rendering at 60Hz.

## React Effects Policy

Direct `useEffect` is banned in `src/components/**` and `src/app/**`. Load the `no-useeffect`
skill before writing effects. Escape hatches: `useMountEffect`, a purpose-built custom hook in
`src/hooks/` (exempt), or a `// effect:audited — <reason>` tag. Enforced by
`pnpm lint:useeffect`.

## Agentic Development Flow

**Where things live — split by durability, and never duplicate:**

| | |
|---|---|
| **Linear**, project `personal_web` | **Plans and state.** Issues, status, what's next, what's deferred, and the design record (decisions, rationale, prior art) as Linear **documents** attached to the project. |
| **The pull request** | **Completion record.** What shipped, how it was verified, known limitations. |
| **This file** | **Conventions.** Rules that outlive any one feature. |

**No prose in the repo: no plans, no completion documents, no component READMEs.** `.github/`
holds only what GitHub runs. A reason the code needs goes in a comment beside it. Planning lives
in Linear so it is visible outside a checkout and does not need a `git pull` to be current. This repo is public, so
keep Linear links and issue numbers out of it. A decision recorded
in two places will disagree within a week: Linear holds the reasoning, this file holds only the
conventions distilled from it, and neither restates the other.

Check Linear for an existing issue before starting work, and open one if the work is
feature-sized — the harness task list is per-session and disappears.

1. **Plan** — for multi-file or architectural work, open a Linear issue in `personal_web`, and
   a Linear document for the design record if the reasoning is substantial. Get approval before
   implementing.
2. **Load skills** — match the task to `.claude/skills/`; prefer the most specific one.
3. **Implement** — smallest reviewable slice; independently valuable commits over one large branch.
4. **Verify** — `pnpm typecheck`, `pnpm lint`, `pnpm lint:css`, `pnpm lint:useeffect`,
   `pnpm test:e2e`. Storybook is the interactive harness for single components.
5. **Ship** — open the PR with `/pr` (`.claude/commands/pr.md`). It carries the
   conventions a reviewer needs when the author was an agent: full-scope summary, a Mermaid
   architecture diagram when the change crosses a boundary, and an Evidence section stating
   what was actually verified rather than what usually passes. Close the issue when it merges.

Decisions settled in design review belong in **this file** (conventions) or in the relevant
**plan** (project specifics) — not in session memory. If you find yourself re-litigating a
decision across sessions, it is missing from here; add it.
