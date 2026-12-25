---
trigger: glob
globs: "src/core/features/**, src/core/states/**, src/app/**, src/proxy.ts, src/core/utils/proxy-modules/**, eslint.config.mjs"
description: "Zustand state, nuqs URL filters, routing guards, and fractal feature colocation/boundary rules."
---

# State, Routing & Fractal Feature Architecture

## A. State & URL Filters
- Global Zustand stores (`src/core/states/`: `auth.tsx`, `breadcrumb.ts`, `cart.ts`) use `createSelectorHooks` (`auto-zustand-selectors-hook`); consume via selectors (e.g. `useAuthSelector.useToken()`, `useAuthSelector.useUser()`).
- Colocate slice-scoped stores (e.g. `useVariantsValidationStore` in `src/core/features/admin/products/product-variants-section/variants-validation-store.ts`).
- Explore filters sync to URL with `nuqs` (`filterSearchParams.ts` separates `nuqs/server` loaders from client UI).

## B. Routing & Guards
- Use `ROUTES` / helpers (e.g. `getCategoryRoute`) from `src/core/constants/misc.ts`; never hardcode paths.
- Request interception & role redirects: `src/proxy.ts` (NextProxy) and `src/core/utils/proxy-modules/auth.ts`.

## C. Fractal Feature Architecture & Colocation
- Organize as `<feature>/<slice>/` + `shared/` (no top-level `components/`, `hooks/`, `states/`):
  - `shop/`: `landing/`, `shop-explore/`, `product-detail/`, `cart/`, `profile/`, `shared/`
  - `admin/`: `products/` (`product-attributes-section/`, `product-colors-section/`, `product-variants-section/`), `users/`, `profile/`, `shared/` (incl. `mobile/`)
  - `signin/`: flat (`SigninForm.tsx`, `OtpForm.tsx`)
- **Colocation & LCA hoisting**: keep UI, `use*.ts`, stores, `*-utils.ts`, `*Palette.ts`, `*SearchParams.ts` inside their slice; hoist to `<feature>/shared/` for 2+ sibling slices, `src/core/` for multiple features.
- **Extraction**: keep local types, helpers, and single-use sub-components inline until ~250+ lines or multi-consumer reuse.
- **ESLint boundaries** (`eslint.config.mjs`): no cross-feature imports; no sibling-slice cross-imports; `<feature>/shared/` cannot import slices; `*-utils.ts`, `*SearchParams.ts`, `*Palette.ts`, `*-data.ts`, `use*.ts` must stay pure. `src/app/**` imports `shop-explore` UI via `index.ts` (keeps `filterSearchParams` usable in server metadata).
- **Entrypoints & hygiene**: expose client UI via `index.ts`; isolate `nuqs/server` / server-only exports. Follow `import/order`, `unused-imports/no-unused-imports`, `@typescript-eslint/consistent-type-imports` (`inline-type-imports`).
