---
trigger: glob
globs: "src/core/constants/breakpoints.*, src/app/breakpoints.generated.css, src/core/hooks/use-mobile.ts, src/core/components/custom/modal-drawer/**, src/core/components/custom/layout/**, src/app/**/*.tsx, src/core/components/**/*.tsx, src/core/features/**/*.tsx, src/app/globals.css"
description: "Semantic responsive breakpoints single source of truth, useIsMobile, ModalDrawer, and ResponsiveSwitch."
---

# Responsive Breakpoints & UI Primitives

- Edit only `src/core/constants/breakpoints.json` (`defaultMobile`: `"tablet"`, `768px`) and run `pnpm breakpoints-sync` -> `scripts/sync-breakpoints.mjs` generates `src/app/breakpoints.generated.css` (`@theme { --breakpoint-*: initial; ... }`, disables `xs:`..`2xl:`). Never edit generated CSS.
- `src/core/constants/breakpoints.ts` exports `BREAKPOINTS`, `BreakpointKey`, `ViewportTier`, `DEFAULT_MOBILE_BREAKPOINT_KEY`, `DEFAULT_MOBILE_BREAKPOINT`, `getMaxWidthQuery`, `getMinWidthQuery`, `getBreakpointQuery`.
- Scale: base `<480px` | `mobile-lg` `480px/30rem` (replaces `xs`) | `tablet-sm` `640px/40rem` (`sm`) | `tablet` `768px/48rem` (`md`, default mobile boundary) | `laptop` `1024px/64rem` (`lg`) | `desktop` `1280px/80rem` (`xl`) | `wide` `1536px/96rem` (`2xl`).
- `useIsMobile` (`src/core/hooks/use-mobile.ts`): `DEFAULT_MOBILE_BREAKPOINT` + `getMaxWidthQuery` via `matchMedia` (`mql.matches`, `0.02px` offset).
- `ModalDrawer` (`src/core/components/custom/modal-drawer/`): `DrawerDialog` `<tablet-sm` (`640px`), `ModalDialog` `>=tablet-sm`.
- `ResponsiveSwitch` (`src/core/components/custom/layout/ResponsiveSwitch.tsx`): defaults to `DEFAULT_MOBILE_BREAKPOINT` (`tablet`/`768px`); mounts only active subtree.
