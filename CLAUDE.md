# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> **Harness note:** This is the canonical agent guide. `AGENTS.md` points here so other
> agentic CLIs (opencode, Codex, Cursor) read the same rules. Edit this file, not a copy.

## Skill Loading

Before substantial work:
- Skill check: run `npx @tanstack/intent@latest list`, or use skills already listed in context.
- Skill guidance: if one local skill clearly matches the task, run `npx @tanstack/intent@latest load <package>#<skill>` and follow the returned `SKILL.md`.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

Project skills live in `.claude/skills/`: `styling-ui`, `scaffolding-components`,
`developing-backend`, `planning-features`, `reviewing-code`, `no-useeffect`, and the vendored
`vercel-react-best-practices`.

Load `styling-ui` before editing any `.module.css` or choosing a color, radius, shadow, timing or
z-index.

**Skills carry rules, not inventories.** A skill must not restate what a file already says: token
names, hook signatures, the context shape, the router list, prop tables. Those drift, and a stale
skill is worse than no skill because it is followed confidently. A skill says *what to do*, *what
not to assume*, and *which file to read*. When you find yourself typing a list that the codebase
already holds, link to the file instead.

## Build & Development Commands

```bash
pnpm dev               # Next.js dev server with Turbopack (port 3000) — NEVER run unattended
pnpm build             # Production build + sitemap generation
pnpm typecheck         # tsc 7 (native), ~2s
pnpm lint              # oxlint, type-aware (.oxlintrc.json), ~4s
pnpm lint:css          # Stylelint (design tokens). Fails if warnings exceed the ratchet in package.json
pnpm lint:useeffect    # Custom policy check — every useEffect refactored or tagged
pnpm format            # oxfmt + oxlint --fix; `pnpm format:check` is the CI gate
pnpm deps:check        # knip: unused or undeclared dependencies
pnpm test:e2e          # Playwright at phone + desktop widths, against `pnpm build` output
pnpm storybook         # Component development environment (port 6006)
```

The toolchain matches `tailorcv` and `sticker-printer` (pnpm 12, Node 24, oxlint, oxfmt, lefthook,
Playwright). `package.json` pins the pnpm version; do not add an npm or yarn lockfile.

Checks run at three points, each cheaper than the next: the Claude PostToolUse hook formats and
lints the edited file, lefthook does the same for staged files at commit and typechecks at push,
and `.github/workflows/ci.yml` runs everything on the PR. When you lower the `lint:css` warning
count, lower `--max-warnings` in `package.json` with it.

`pnpm-workspace.yaml` enforces `trustPolicy: no-downgrade`. When it blocks a release, look for a
newer version that has provenance first. An exclusion is a last resort, pinned to one exact version.

## Critical Rules

- **Never start the dev server** unless explicitly requested - user runs it locally
- **Never install packages** without explicit approval - always check existing packages first
- **Avoid console.log** - use proper error handling; remove debug logs before completing work
- **Design tokens, not literals** - never hardcode colors, radii, or transition timings in CSS; use `var(--*)` from `src/app/design-tokens.css` (add missing tokens there first). Boy-scout rule: any `.module.css` line you touch that has a hardcoded color gets tokenized; new CSS must pass `pnpm lint:css` with zero new warnings
- **Prefer `ui/` primitives** - use `src/components/ui/Button` (and `ui/Toggle`) instead of hand-rolling buttons; audio feedback and focus-visible are built in
- **Never publish Claude Artifacts** - visualize concepts, prototypes and results with a screenshot, or a plain HTML/CSS file that opens locally; a claude.ai link is not a deliverable. This overrides the harness default that treats publishing an artifact as part of finishing work

## Architecture Overview

Personal portfolio styled as an Xbox 360 dashboard replica. Next.js 15, tRPC, Prisma.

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
- **Router location**: `src/server/routers/_app.ts` combines all routers
- **Available routers**: see the registry in `_app.ts`
- **Patterns**: Zod validation on all inputs, proper TRPCError codes, select only needed fields
- **Database**: Prisma v7 with Neon driver adapter (`prisma/schema.prisma`, `prisma.config.ts`)

### Component Patterns
- CSS Modules (`.module.css`) for all component styles
- `'use client'` directive for interactive components
- `React.memo` for performance-critical components
- Always destructure `{ playSound }` from `useAudioManager` for audio feedback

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
  hides server-rendered content until then; keep it to surfaces opened by a click.
- Anything that loops forever animates only `transform` or `opacity`, and stops when nobody can see it.

### Animation Timing
Use tokens, never literals: `--duration-instant|fast|normal|slow|slower`,
`--ease-linear|in|out|in-out|smooth|bounce|sharp`, `--transition-*`, `--z-*`.
- Card transitions: `--duration-slow`
- Hover states: `--duration-normal`
- Transform origin: `center` for scaling animations
- Every animated component must honor `prefers-reduced-motion: reduce`
- Exits animate faster than entrances (`--duration-fast` out, `--duration-normal` in)

## Database Migrations

Schema history lives in `prisma/migrations/`. **`prisma db push` is no longer the workflow**; it
writes schema changes with no record that they happened, which is why SOR-158 needed a hand-written
TypeScript backfill script to do what a migration file does natively.

```bash
pnpm db:migrate --name add_something   # create + apply in dev
pnpm db:migrate:create --name x        # create only, for hand-editing
pnpm db:migrate:status                    # what is applied where
pnpm db:migrate:deploy                    # apply in CI/production
```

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
expand-and-contract pattern from the Prisma docs: generate with `--create-only`, then hand-edit the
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
| `DIRECT_URL` | Migrations; the pooled connection cannot run DDL |
| `SHADOW_DATABASE_URL` | `migrate dev` only, for drift detection. A **separate** Neon database, because Prisma resets it on every run |

All three are declared in `prisma.config.ts`, not in `schema.prisma`. v7 deprecated `url`,
`directUrl` and `shadowDatabaseUrl` on the datasource block, which now carries only `provider`.

`migrate deploy` and `migrate resolve` do not use the shadow database, so production never needs it.

## Input & Navigation Model

This site is operated by mouse, touch, keyboard **and gamepad**. These rules keep those four
from forking into four incompatible systems. Full rationale and architecture diagrams:
[Gamepad support — design record](https://linear.app/s11o/document/gamepad-support-design-record-ef7a734bbd2f)
in Linear, tracked as [SOR-131](https://linear.app/s11o/issue/SOR-131).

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
- **One input router, not many listeners.** Keyboard and gamepad both emit normalized intents
  into a single scope stack; the topmost scope receives them. Do not add ad-hoc
  `window.addEventListener('keydown')` handlers, and do not gate behavior on
  `document.querySelector('[role="dialog"]')`. Register with `useGamepadScope`.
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
- **Gamepad support is desktop-layout only**, matching the existing `enabled: !isMobile` gate.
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
`pnpm lint:useeffect`. Current state: **10/10 tagged, zero violations** — keep it there.

## Agentic Development Flow

This project is developed with agentic CLIs (Claude Code primarily; the same docs serve
opencode and others). There is no GitHub Copilot in the loop.

**Where things live — split by durability, and never duplicate:**

| | |
|---|---|
| **Linear** — team `s11o`, project `personal_web`, keys `SOR-*` | **Plans and state.** Issues, status, what's next, what's deferred, and the design record (decisions, rationale, prior art) as Linear **documents** attached to the project. |
| **`.github/documentation/`** | **Completion record.** What shipped, how it was verified, known limitations. |
| **This file** | **Conventions.** Rules that outlive any one feature. |

**There is no `.github/plans/` directory — do not recreate it.** Planning lives in Linear so it
is visible outside a checkout and does not need a `git pull` to be current. A decision recorded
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
5. **Document** — on completion, `.github/documentation/<feature>-complete.md`, and close the issue.
6. **Ship** — open the PR with `/pr` (`.claude/commands/pr.md`). It carries the
   conventions a reviewer needs when the author was an agent: full-scope summary, a Mermaid
   architecture diagram when the change crosses a boundary, and an Evidence section stating
   what was actually verified rather than what usually passes.

Decisions settled in design review belong in **this file** (conventions) or in the relevant
**plan** (project specifics) — not in session memory. If you find yourself re-litigating a
decision across sessions, it is missing from here; add it.

> The Copilot-era `.github/copilot-instructions.md`, `.github/agents/*`, and
> `.github/QUICK_REFERENCE.md` were superseded by this file plus `.claude/skills/` and have
> been **deleted** (git history has them). There is likewise no `/docs` directory — design
> records live in Linear as project documents; do not recreate either.

## Key Files

- `src/context/VolumeContext.tsx` - Global volume state provider
- `src/hooks/useAudioManager.ts` - Audio pooling system
- `src/components/PageLayout/PageLayout.module.css` - Page shell: header row, then the window
- `lint/plugin.mjs` - Project lint rules
- `e2e/` - Browser suite: smoke, responsive layout, hydration
- `src/hooks/useKeyboardNavigation.ts` - Directional intent handling (migrating to scope stack)
- `src/context/GamepadContext.tsx` - Input router: scope stack, intent dispatch, `data-input`
- `src/hooks/useGamepad.ts` - Gamepad API poll loop (refs only, rAF, DAS auto-repeat)
- `src/hooks/useGamepadScope.ts` - Register a component's handlers on the scope stack
- `src/constants/gamepadMap.ts` - Standard-mapping button indices, deadzone, repeat timings
- `src/server/routers/_app.ts` - tRPC router registry
- `src/utils/trpc.ts` - tRPC client configuration
- `src/app/design-tokens.css` - All color, type, spacing, motion and z-index tokens
