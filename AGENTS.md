# fine-shop — Agent Guidelines

Single source of truth for AI agents in this repo. Detailed domain rules live in `.agents/rules/`.

## 1. Tech Stack
- **Framework**: Next.js 16 (React 19, Turbopack, App Router, Server Actions, Typed Routes)
- **Language**: TypeScript 5 (strict; `@/*` -> `./src/*`, `@/core` -> `./src/core`)
- **UI/Styling**: Tailwind CSS v4, `@base-ui/react`, `@radix-ui/react-slot`, `shadcn/ui`, `lucide-react`, `embla-carousel-react`, `swiper`, `yet-another-react-lightbox`, `sonner`, `recharts`, `date-fns-jalali`
- **Data/State**: TanStack Query v5, `axios` (`src/core/services/configs/fetcher/`), Zustand + `auto-zustand-selectors-hook`, `nuqs`
- **Forms/Validation**: `react-hook-form`, `@hookform/resolvers`, Zod
- **Tables/Virtual**: `@tanstack/react-table`, `@tanstack/react-virtual`
- **Type Guards**: `@sindresorhus/is` v8 (use the `sindresorhus-is` skill when installed)
- **Mocking/Testing/PM**: MSW (`src/instrumentation.ts` when `NEXT_PUBLIC_API_MOCKING=true`), Vitest (`vitest.config.ts`, `node` env, `src/**/*.test.ts`), `pnpm`

## 2. Directory Map
- `spec/`: local drop folder for feature specs (contents gitignored except `spec/README.md`) | `public/`: static assets, MSW `mockServiceWorker.js` | `scripts/`: shell & maintenance scripts
- `src/app/`: `(shop)/` (`/`, `/shop`, `/shop/[slug]`, `/shop/category/[slug]`, `/cart`, `/profile/*`), `admin/` (`/admin/products`, `/admin/products/create-update`, `/admin/users`, `/admin/profile`), `signin/` (`/signin`, `/signin/verify`), `globals.css`, `layout.tsx`
- `src/core/`: `components/` (`ui/`, `custom/{layout,modal-drawer,table}/`), `constants/` (`breakpoints.{json,ts}`, `misc.ts`, `product-attribute-colors.ts`), `contracts/` (`address/`, `cart/`, `category/`, `product/`, `user/`), `features/` (`admin/`, `shop/`, `signin/`), `hooks/`, `mocks/`, `services/` (`configs/`, `domains/{auth,cart,categories,products,profile,users}/`, `shared/`, `error-messages.ts`), `states/` (`auth.tsx`, `breadcrumb.ts`, `cart.ts`), `types/`, `utils/`, `validation-schema/`
- `src/lib/`: `image-optimizer/` (client/server image optimization pipeline + unit tests)
- `src/instrumentation.ts`, `src/proxy.ts` | Root: `components.json`, `eslint.config.mjs`, `next.config.ts`, `package.json`, `tsconfig.json`, `vitest.config.ts`

## 3. Commands (`pnpm`)
- `dev` (sync breakpoints + typegen/tsc + Turbopack) | `typegen` (route types + `tsc --noEmit`) | `check` (`tsc --noEmit`) | `lint` (ESLint)
- `full-check` (breakpoints-check + `tsc` + ESLint) | `verify` (`full-check` + Vitest) | `build` (sync breakpoints + typegen + `tsc` + `next build`)
- `breakpoints-sync` / `breakpoints-check` (generate / verify `src/app/breakpoints.generated.css`)
- `mock-sync` / `mock-init` (sync MSW schema / re-init `public/mockServiceWorker.js`) | `test` / `test-watch` (Vitest)

## 4. Strict Agent Rules
1. **English comments only**: all code comments, docstrings, and config annotations must be English (never Persian).
2. **Aliases**: use `@/core/...` or `@/...` instead of fragile relative paths (`../../..`).
3. **Placement**: generic UI -> `src/core/components/ui/`; reusable widgets -> `src/core/components/custom/`; route-specific -> feature/app dir.
4. **Schemas**: shared -> `src/core/validation-schema/`; domain forms/payloads/mappers -> `src/core/contracts/<domain>/`.
5. **Dynamic keys**: preserve with `preserveTransformKeys` in `api.*` options (see `.agents/rules/api-services.md`).
6. **Dependencies**: no speculative installs; must be React 19 / Next.js 16 compatible.
7. **Breakpoints**: semantic classes (`mobile-lg:`, `tablet-sm:`, `tablet:`, `laptop:`, `desktop:`, `wide:`) and `BREAKPOINTS` only; never hardcoded px or raw `xs:/sm:/md:/lg:/xl:/2xl:` (see `.agents/rules/responsive-ui.md`).
8. **Type guards**: prefer `@sindresorhus/is` (`isNull`, `isUndefined`, `isNullOrUndefined`, `isEmptyString`, `isNumber`, `isPositiveNumber`, `isString`, `isObject`) over manual `typeof`/`null`/`undefined` checks.
9. **Current docs (Context7)**: for unfamiliar, config, or major-version package APIs, verify via `context7_context7` (`resolve-library-id` -> `query-docs` w/ `package.json` version) instead of stale memory; skip for local/verified patterns (see `.agents/rules/context7-docs.md`).
10. **Bold typography**: when using bold text, use `font-vazir-bold`; if it is unavailable, notify the user and fall back to Tailwind's standard `font-bold`.

## 5. Modular Project Rules (`.agents/rules/`)
- `api-services.md` (`glob`): API transport, `normalizeApiError`, `transformKeys`, domain suffixes, caching, contracts.
- `responsive-ui.md` (`glob`): `breakpoints.json`, `useIsMobile`, `ModalDrawer`, `ResponsiveSwitch`.
- `feature-architecture.md` (`glob`): Zustand, `nuqs`, `ROUTES`/`proxy.ts`, fractal slices, ESLint boundaries.
- `context7-docs.md` (`model_decision`): Context7 MCP workflow and token-saving rules for package docs.
- `ram-cpu-auditor-invariant.md` (`model_decision`): Next.js RAM/CPU audit invariants.

## 6. On-Demand Skills (`.agents/skills/`) & Agents (`.agents/agents/`)
- `fine-shop-engineer` (`.agents/agents/fine-shop-engineer.md`): bounded single-slice dev/maintenance specialist (`live-map.mjs` + `verify-task.mjs` + dev hooks).
- `fine-shop-engineer-intro`: manual concise introduction card for `fine-shop-engineer` (`.agents/skills/fine-shop-engineer-intro/SKILL.md`).
- `spec-harness`: gated 6-doc Persian spec/task generator + validator (`.agents/skills/spec-harness/SKILL.md`).
- `spec-to-code-harness`: approved spec -> frontend vertical slice execution + `check-fe-slice.mjs` (`.agents/skills/spec-to-code-harness/SKILL.md`).
- `gh-issue-projector`: finalized specs -> ephemeral `.tmp/gh-issue-<slug>.md` draft (`.agents/skills/gh-issue-projector/SKILL.md`).
- `draft-gh-issue`: slash-command wrapper invoking `gh-issue-projector` (`.agents/skills/draft-gh-issue/SKILL.md`).
- `nextjs-ram-cpu-auditor`: read-only Next.js server RAM/CPU diagnostic matrix (`.agents/skills/nextjs-ram-cpu-auditor/SKILL.md`).
- `audit-ram-cpu`: slash-command runbook activating baseline snapshot + read-only audit hooks (`.agents/skills/audit-ram-cpu/SKILL.md`).
- `shadcn`: shadcn/ui component, registry, and design-system workflow (`.agents/skills/shadcn/SKILL.md`).
- `migrate-radix-to-base`: Radix UI to Base UI migration reference (`.agents/skills/migrate-radix-to-base/SKILL.md`).
- `vercel-react-best-practices`: React/Next.js performance optimization rules (`.agents/skills/vercel-react-best-practices/SKILL.md`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
