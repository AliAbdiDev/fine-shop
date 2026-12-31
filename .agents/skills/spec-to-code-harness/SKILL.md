---
name: spec-to-code-harness
description: >-
  Reads approved engineering specs (from an external vault path such as
  <external-vault-path>/features/<slug> or local docs/features/<slug>), aligns them
  with fine-shop's real contracts, architecture, and rules via a mandatory
  Alignment Gate, implements the frontend vertical slice task-by-task, and
  verifies results with deterministic black-box checks. Use when asked to
  implement a spec'd feature on the frontend or run spec-to-code-harness. Do
  NOT use for writing specs (use spec-harness), backend implementation, or
  trivial one-line edits.
---

# Spec-to-Code Harness — Frontend Vertical Slice Execution

## Operating Principles

1. **Reuse Repo Rules, Never Duplicate:** Defer to `AGENTS.md` and `.agents/rules/` (`api-services.md`, `responsive-ui.md`, `feature-architecture.md`, `context7-docs.md`) instead of copying their content into plans or output.
2. **Scoped Read Budget:** Never scan the whole repository. Read ONLY the target spec files and the exact existing repo slices touched by the feature.
3. **External Vault Friendly:** Accept an absolute spec folder path (e.g., `<external-vault-path>/features/<slug>`) or local `docs/features/<slug>`. Never copy Obsidian vault files into the repository or modify vault files unless explicitly asked.
4. **English Comments Only:** Every code comment and config annotation must be clear English (never Persian). Keep Persian UX Copy strings strictly in UI/copy constants matching `frontend-tasks.md`.
5. **No Scope Creep:** Implement only what the approved `FE-xx` tasks and spec require — no extra props, aliases, speculative installs, or unrelated refactors.
6. **Black-Box Scripts:** Execute `.agents/skills/spec-to-code-harness/scripts/check-fe-slice.mjs` directly (or with `--help`). Never read the script's source code into context.

## 5-Phase Gated State Machine

### Phase 0: Spec-to-Codebase Alignment Gate (Mandatory Before Planning)
1. **Read ONLY relevant spec files:**
   - `frontend-tasks.md` (tasks + UX Copy table)
   - `backend-requirements.md` (endpoint paths, JSON contracts, error/warning codes)
   - Related domain doc(s) (e.g., `domain/<domain>.md` or `domains/*<domain>*.md`)
   - Frontend & Integration sections of `test-tasks.md`
   - Any `adr/` file referenced for non-negotiable frontend constraints
2. **Inspect ONLY relevant repo paths:**
   - Related existing contracts under `src/core/contracts/<domain>/`
   - Existing services/mocks/states under `src/core/services/domains/<domain>/`, `src/core/mocks/`, `src/core/states/`
   - Target feature/route paths under `src/core/features/` and `src/app/`
   - Load `.agents/rules/api-services.md`, `responsive-ui.md`, and `feature-architecture.md` ONLY as needed for the layers being built.
3. **Output a compact Alignment Table** before planning or editing:
   - Columns: task ID (`FE-xx`), existing repo asset, planned action (create/update/reuse), contract or rule note.
4. **STOP Gate:** If ANY contract mismatch (field name, ID type, endpoint, error code), ambiguity, missing UX copy, or architectural decision surfaces, STOP immediately and ask concise, numbered Persian questions (one decision per question, with recommended option, every line starting with a Persian word). Wait for user confirmation before advancing.

### Phase 1: Implementation Plan Gate (Mandatory Before Any Code Edit)
1. After Phase 0 is clean (and any blocking questions are resolved), write a concise, scannable implementation plan inside the project at `.agents/plans/<feature-slug>-fe-plan.md` (do NOT modify any file under `src/` yet).
2. Keep the plan RTL-safe in Persian (every prose/heading/bullet/table line starts with a Persian word, no task checkboxes, minimal inline backticks) with these 5 compact sections:
   - **Goal & Scope:** covered `FE-xx` tasks and explicit out-of-scope items.
   - **Exact File Map:** files to create, update, or reuse grouped by layer (`contracts`, `services/mocks`, `state/hooks`, `UI/routes`, `tests`).
   - **Contract & Rule Alignment:** reused repo types/components and which `.agents/rules/` apply.
   - **Ordered Execution Steps & Edge Cases:** exact task sequence plus handled states (`loading`, `empty`, `error`, retries, cross-tab, expiry, etc.).
   - **Verification Plan:** `check-fe-slice.mjs`, `pnpm full-check`, `pnpm test`, and any manual browser checks.
3. **HARD STOP Approval Gate:** Share a clickable link to the saved plan file and explicitly ask the user for approval to start implementation based on that plan. Wait for explicit approval before moving to Phase 2.

### Phase 2: Vertical-Slice Implementation (Strict Layer Order)
Execute approved `FE-xx` tasks strictly according to the approved plan in dependency order:
1. **Contracts & Type Guards** — `src/core/contracts/<domain>/` (`types.ts`, `schema.ts`, `mappers.ts`). Reuse existing domain types (never reshape backend contracts inside UI components). Use `@sindresorhus/is` guards.
2. **API Services, Queries & MSW Mocks** — `src/core/services/domains/<domain>/` and `src/core/mocks/`. Follow `.agents/rules/api-services.md` (`preserveTransformKeys` for dynamic keys, `normalizeApiError`, Mock-first parallel development).
3. **State & Hooks** — `src/core/states/` or feature hooks. Follow `.agents/rules/feature-architecture.md` (Zustand selectors, `nuqs`, guest/auth boundaries, error rollback, cross-tab sync if spec'd).
4. **UI Components & Route Wiring** — reuse `src/core/components/{ui,custom}/`. Follow `.agents/rules/responsive-ui.md` (semantic breakpoints only: `mobile-lg:`, `tablet-sm:`, `tablet:`, `laptop:`, `desktop:`, `wide:`). Use exact Persian strings from the spec's UX Copy table. Handle `loading`, `empty`, `error`, and spec'd edge states.
5. **Unit Tests** — `src/**/*.test.ts` (Vitest `node` env) covering pure logic, mappers, validation, clamping, expiry, and state helpers traced to `T-FE-xx`.

Notes:
- For unfamiliar or major-version library APIs, check Context7 per `.agents/rules/context7-docs.md`.
- For Next.js 16-specific APIs, check `node_modules/next/dist/docs/` first per `AGENTS.md`.

### Phase 3: Deterministic Verification Gate
Run the black-box slice check and project checks (never read script source):

```bash
node .agents/skills/spec-to-code-harness/scripts/check-fe-slice.mjs --files <changed-files...>
pnpm full-check
pnpm test
```

- If `--files` is omitted, `check-fe-slice.mjs` inspects all changed/untracked files under `src/` via `git status`.
- Fix ONLY reported `[FAIL]` items (max 2 retries) and re-run failing commands.
- Optionally recommend `diff-reviewer` before commit or `vercel-react-best-practices` for a follow-up performance pass.

### Phase 4: Traceability Summary
Respond concisely in RTL-safe Persian (every line starts with a Persian word) with a compact table mapping each completed `FE-xx` and `T-FE-xx` item to its file links and real verification status (`PASS`, `FAIL`, or manual browser verification still needed). Never claim a check ran if it was not executed.
