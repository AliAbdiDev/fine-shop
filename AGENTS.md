# Project Guidelines & Architecture — fine-shop

This document is the single source of truth for AI agents (Antigravity) working in this codebase. Read this first to minimize token overhead and adhere strictly to existing patterns.

---

## 1. Tech Stack Overview

- **Framework**: Next.js 16 (React 19, Turbopack, App Router, Server Actions, Typed Routes)
- **Language**: TypeScript 5 (Strict mode enabled, `@/*` pointing to `./src/*`, `@/core` to `./src/core`)
- **Styling & UI**: Tailwind CSS v4, `@base-ui/react`, `@radix-ui/react-slot`, `shadcn/ui`, `lucide-react`, `embla-carousel-react`, `swiper`, `yet-another-react-lightbox`, `sonner`, `recharts`, `date-fns-jalali`
- **Data Fetching & Caching**: TanStack Query v5 (client-side caching), `axios` wrapped by the custom fetcher layer (`src/core/services/configs/fetcher/`)
- **State & URL State**: Zustand with `auto-zustand-selectors-hook`, `nuqs` (URL-synced filters/search params)
- **Forms & Validation**: `react-hook-form`, `@hookform/resolvers`, Zod (`src/core/validation-schema/` for shared schemas, `src/core/contracts/<domain>/schema.ts` for domain form schemas)
- **Tables & Virtualization**: `@tanstack/react-table`, `@tanstack/react-virtual`
- **Type Guards & Conditionals**: `@sindresorhus/is` (preferred for runtime type checks and conditional guards)
- **API Mocking**: MSW (Mock Service Worker) initialized in `src/instrumentation.ts` when `NEXT_PUBLIC_API_MOCKING=true`
- **Testing**: Vitest (`vitest.config.ts`, pure `node` environment, `src/**/*.test.ts`)
- **Package Manager**: pnpm

---

## 2. Directory Structure

```text
fine-shop/
├── public/                     # Static assets & MSW mockServiceWorker.js
├── scripts/                    # Shell & maintenance scripts
├── src/
│   ├── app/                    # Next.js App Router routes
│   │   ├── (shop)/             # Public storefront (`/`, `/shop`, `/shop/[slug]`, `/shop/category/[slug]`, `/cart`, `/profile/*`)
│   │   ├── admin/              # Admin dashboard (`/admin/products`, `/admin/products/create-update`, `/admin/users`, `/admin/profile`)
│   │   ├── signin/             # Authentication (`/signin`, `/signin/verify`)
│   │   ├── globals.css         # Tailwind global styles
│   │   └── layout.tsx          # Root layout with QueryProvider
│   ├── core/                   # Shared architectural core
│   │   ├── components/         # UI primitives (`ui/`), sidebar/nav shell, & compound widgets (`custom/` incl. `layout/`, `modal-drawer/`, `table/`)
│   │   ├── constants/          # App constants (`breakpoints.json` + `breakpoints.ts` single source of truth, `misc.ts` with `ROUTES`, `product-attribute-colors.ts`)
│   │   ├── contracts/          # Domain API/form contracts (`product/` with `types.ts`, `schema.ts`, `mappers.ts`, `index.ts`)
│   │   ├── features/           # Fractal feature modules (`admin/`, `shop/`, `signin/`)
│   │   ├── hooks/              # Reusable React hooks (`use-mobile`, `useDebounce`, `useHashBackCloset`, `usePaginationQuery`, `useSpringIndicator`, `useUpload`)
│   │   ├── mocks/              # MSW handlers, schema, and server sync scripts
│   │   ├── services/           # Network & data access layer (domain co-located)
│   │   │   ├── configs/        # `api.ts` (`axiosInstance`), custom `fetcher/`, TanStack `query/` setup
│   │   │   ├── domains/        # Vertical domain modules (`products/`, `categories/`, `auth/`, `profile/`, `users/`)
│   │   │   ├── shared/         # Cross-domain primitives (`keys.ts`, `cookies.ts`)
│   │   │   └── error-messages.ts # Backend/internal error codes and messages
│   │   ├── states/             # Global Zustand stores (`auth.tsx`, `breadcrumb.ts`, `cart.ts`)
│   │   ├── types/              # Domain entities (`entities.types.ts`) & shared types
│   │   ├── utils/              # Pure utilities (`helpers.ts`, `calculate.ts`, `form-data.ts`, `jalali.ts`, `routeBuilder.ts`, `cart-toast.tsx`, `cookie/`, `proxy-modules/`)
│   │   └── validation-schema/  # Shared Zod schemas (`address.ts`, `misc.ts`, `user.ts`)
│   ├── instrumentation.ts      # Server-side runtime instrumentation (MSW setup)
│   └── proxy.ts                # Next.js route proxy / auth middleware
├── components.json             # Shadcn configuration
├── eslint.config.mjs           # ESLint rules, import order & architectural boundaries
├── next.config.ts              # Next.js configuration
├── package.json                # Project dependencies and npm scripts
├── tsconfig.json               # Path aliases and TS options
└── vitest.config.ts            # Vitest configuration (node environment, @/* alias)
```

---

## 3. Core Architectural Patterns

### A. Two-Shape API Layer (Contract vs. Client) & Key Casing
To prevent backend response changes from breaking UI components, this codebase enforces strict decoupling:
1. **Contract Layer** (`src/core/services/configs/fetcher/types/contract.types.ts`):
   - Represents the raw JSON envelope returned by the backend.
2. **Client Layer** (`src/core/services/configs/fetcher/types/client.types.ts`):
   - Represents the clean domain entity consumed by the frontend.
3. **Adapter** (`src/core/services/configs/fetcher/adapters.ts`):
   - Single boundary functions `contractToClient` (envelope unwrapping) and `errorToClient` (error detail normalization). Callers never see or depend on the contract envelope directly.
4. **API Client** (`src/core/services/configs/api.ts`):
   - Built on `axios` (`paramsSerializer: { indexes: null }`, automatic `Authorization: Bearer` header, `Content-Type` removal for `FormData`).
   - Interceptors automatically run `transformKeys` (`src/core/utils/helpers.ts`): outgoing `data`/`params` (`object`, `array`, `FormData`, `URLSearchParams`) convert to `snake_case`, and incoming `2xx` responses convert to `camelCase`.
   - Use `skipTransform: true` to disable casing conversion for a request, or `preserveTransformKeys` (e.g. `["attributes"]` in `products-api.ts`) to keep dynamic subtree keys untouched.
   - Methods never throw; in client `*-queries.ts` hooks always unwrap with `unwrap(res)` (throws `ApiClientError`), whereas in Server Actions and RSC loaders check `res.ok` directly.
   - Global error toast notifications in `src/core/services/configs/query/queryClient.ts` are handled in `mutationCache` only (not `queryCache`).

### B. Domain Co-location, Query Keys & Cache Invalidation
- Organize API domains vertically under `src/core/services/domains/<domain>/` using explicit runtime suffixes instead of `client/` vs `server/` folders or mixed `index.ts` barrels:
  - `<domain>-types.ts` — pure TypeScript types (runtime-agnostic)
  - `<domain>-keys.ts` — TanStack Query keys via `createKeys` (`src/core/services/shared/keys.ts`)
  - `<domain>-api.ts` — pure `api.*` transport functions shared by both client hooks and Server Components (runtime-agnostic)
  - `<domain>-queries.ts` (`"use client"`) — TanStack Query hooks consuming `<domain>-api.ts` and `<domain>-keys.ts`
  - `<domain>-actions.ts` (`"use server"`) — domain-specific Next.js Server Actions
- Current domains create only the files they need: `products/` & `categories/` (`api`, `keys`, `queries`, `types`), `users/` (`api`, `keys`, `queries`), `auth/` (`actions`, `types`), and `profile/` (`actions`, `keys`).
- Auth and profile Server Actions persist the user profile in the `httpOnly` `user-profile` cookie (via `cookieOptions` in `src/core/services/shared/cookies.ts`).
- Invalidate client queries on mutation success via `queryClient.invalidateQueries({ queryKey: productKeys.lists() })`.
- Client-side long-lived caching uses TanStack Query `staleTime: Infinity` (e.g., `useCategories`, `useColors`, and landing product sliders via `useProducts` options).
- Service runtime boundaries are enforced by ESLint `import/no-restricted-paths` rules in `eslint.config.mjs`.

### C. Domain Contracts (`src/core/contracts/<domain>/`)
- Complex domain forms decouple API payloads/responses from UI form values inside `src/core/contracts/<domain>/` (currently `product/`):
  - `types.ts` — domain response & request payload types (`ProductDetailResponse`, `ProductListItemResponse`, `ProductPayload`, `UpdateProductPayload`, etc.)
  - `schema.ts` — Zod form schema & inferred form value type (`productSchema`, `ProductFormValues`)
  - `mappers.ts` — pure bidirectional mapping functions (`productDetailToForm`, `productFormToCreatePayload`, `productFormToUpdatePayload`)
  - `index.ts` — barrel re-exporting `types`, `schema`, and `mappers`
- Shared/generic validation primitives and cross-domain schemas live in `src/core/validation-schema/` (`misc.ts`, `user.ts`, `address.ts`).

### D. State Management & Responsive UI Patterns
- Global Zustand stores live in `src/core/states/` (`auth.tsx`, `breadcrumb.ts`, `cart.ts`) and are wrapped with `createSelectorHooks` (`auto-zustand-selectors-hook`). Use dedicated selector hooks (e.g. `useAuthSelector.useToken()`, `useAuthSelector.useUser()`) to avoid unnecessary re-renders.
- Slice-scoped Zustand stores stay colocated inside their consuming feature module (e.g. `useVariantsValidationStore` in `src/core/features/admin/products/product-variants-section/variants-validation-store.ts`).
- **Responsive Breakpoints (Single Source of Truth)**:
  - `src/core/constants/breakpoints.json` is the sole editable source for all breakpoint pixel thresholds and `defaultMobile` (`"tablet"`, `768px`).
  - `scripts/sync-breakpoints.mjs` generates `src/app/breakpoints.generated.css` with Tailwind CSS v4 `@theme { --breakpoint-*: initial; ... }`, disabling default raw prefixes (`xs:`, `sm:`, `md:`, `lg:`, `xl:`, `2xl:`). Never edit `src/app/breakpoints.generated.css` directly.
  - `src/core/constants/breakpoints.ts` exports typed `BREAKPOINTS`, `BreakpointKey`, `ViewportTier`, `DEFAULT_MOBILE_BREAKPOINT_KEY`, `DEFAULT_MOBILE_BREAKPOINT`, and media query helpers (`getMaxWidthQuery`, `getMinWidthQuery`, `getBreakpointQuery`) for hooks and JS widgets (such as Swiper).
  - Semantic breakpoint contract (industry-standard mobile-first scale, preserving every existing project threshold):
    - Base (`< 480px`): compact mobile phones
    - `mobile-lg:` (`480px` / `30rem`, replaces `xs:`) — large / landscape phones
    - `tablet-sm:` (`640px` / `40rem`, replaces `sm:`) — phablets / compact small tablets
    - `tablet:` (`768px` / `48rem`, replaces `md:`) — standard tablets (default `useIsMobile` / `ResponsiveSwitch` boundary)
    - `laptop:` (`1024px` / `64rem`, replaces `lg:`) — laptops & landscape tablets
    - `desktop:` (`1280px` / `80rem`, replaces `xl:`) — standard desktop monitors
    - `wide:` (`1536px` / `96rem`, replaces `2xl:`) — large monitors / widescreen
  - `useIsMobile` (`src/core/hooks/use-mobile.ts`) consumes `DEFAULT_MOBILE_BREAKPOINT` and `getMaxWidthQuery` via `matchMedia` (`mql.matches`, `0.02px` offset) instead of hardcoded numbers or `window.innerWidth`.
  - `ModalDrawer` (`src/core/components/custom/modal-drawer/`) renders `DrawerDialog` below `tablet-sm` (`640px`) and `ModalDialog` from `tablet-sm` upwards.
  - `ResponsiveSwitch` (`src/core/components/custom/layout/ResponsiveSwitch.tsx`) defaults to `DEFAULT_MOBILE_BREAKPOINT` (`tablet` / `768px`) and mounts only the active mobile or desktop subtree to avoid duplicate form/state mounts.
- Storefront explore filters are URL-synced with `nuqs` (`filterSearchParams.ts` exports `nuqs/server` loaders separately from client UI entrypoints).

### E. Routing & Route Guards
- Route paths must reference `ROUTES` (and helpers like `getCategoryRoute`) in `src/core/constants/misc.ts` rather than hardcoded string literals.
- Request intercepting and role-based redirects are managed centrally in `src/proxy.ts` (NextProxy) and `src/core/utils/proxy-modules/auth.ts`.

### F. Fractal Feature Architecture & Colocation
- **Fractal Slice Structure (`<feature>/<slice>/` + `shared/`)**: Features are organized by domain slices rather than top-level technical folders (`components/`, `hooks/`, `states/`):
  - `shop/`: `landing/`, `shop-explore/`, `product-detail/`, `cart/`, `profile/` + `shared/`
  - `admin/`: `products/` (sub-modules: `product-attributes-section/`, `product-colors-section/`, `product-variants-section/`), `users/`, `profile/` + `shared/` (incl. `mobile/`)
  - `signin/`: flat (`SigninForm.tsx`, `OtpForm.tsx`)
- **Colocation & LCA Hoisting Rule**: Keep UI, hooks (`use*.ts`), stores, utils (`*-utils.ts`), constants (`*Palette.ts`), and schemas (`*SearchParams.ts`) colocated inside their consuming slice. Only hoist a module to `<feature>/shared/` when two or more sibling slices need it, or to `src/core/` when multiple features need it.
- **Threshold-Based Extraction**: Keep local types, small helpers, and single-consumer sub-components in the consuming file until real size (~250+ lines) or multi-consumer reuse justifies extraction.
- **Boundary Enforcement (`eslint.config.mjs`)**: Features cannot import from other features; sibling slices within a feature cannot cross-import each other; `<feature>/shared/` cannot import from sibling slices; `*-utils.ts`, `*SearchParams.ts`, `*Palette.ts`, `*-data.ts`, and `use*.ts` must remain pure. `src/app/**` must import `shop-explore` UI through its `index.ts` entrypoint (keeping `filterSearchParams` available for server metadata).
- **Server/Client Entrypoints**: Expose client feature entrypoints via `index.ts` and keep `nuqs/server` or server-only exports separate so pages never pull client hooks into server metadata or server code into client bundles.
- **Import & Type Hygiene (`eslint.config.mjs`)**: Follow `import/order` grouping, `unused-imports/no-unused-imports`, and `@typescript-eslint/consistent-type-imports` (`inline-type-imports`).

---

## 4. Key Developer Commands

```bash
pnpm dev               # Sync breakpoints CSS, run typegen/tsc, and start dev server with Turbopack
pnpm typegen            # Generate Next.js route types and run tsc --noEmit
pnpm check              # Run TypeScript compiler check (tsc --noEmit)
pnpm lint               # Run ESLint validation
pnpm full-check         # Check breakpoints sync, tsc, and ESLint together
pnpm build              # Full production build (breakpoints sync + typegen + tsc + next build)
pnpm breakpoints-sync   # Regenerate src/app/breakpoints.generated.css from breakpoints.json
pnpm breakpoints-check  # Verify src/app/breakpoints.generated.css is in sync with breakpoints.json
pnpm mock-sync          # Sync MSW schema from remote/local definitions
pnpm mock-init          # Re-initialize public/mockServiceWorker.js
pnpm test               # Run unit tests once (vitest run)
pnpm test-watch         # Run unit tests in watch mode (vitest)
```

---

## 5. Strict Guidelines for AI Agents

1. **English Comments Only**:
   - All code comments, docstrings, and config annotations must be written in English only. Never include Persian comments in code files.
2. **Path Aliases**:
   - Use `@/core/...` or `@/...` for internal imports. Avoid fragile relative paths (`../../..`).
3. **Component Placement**:
   - Place generic primitives in `src/core/components/ui/`.
   - Place reusable compound widgets in `src/core/components/custom/`.
   - Place route-specific components in their respective feature or app directory.
4. **Validation Schemas & Contracts**:
   - Place shared/generic Zod schemas in `src/core/validation-schema/` (`misc.ts`, `user.ts`, `address.ts`).
   - Place domain form schemas, API response/payload types, and bidirectional mappers in `src/core/contracts/<domain>/`.
5. **Dynamic Key Preservation**:
   - When an endpoint sends or returns objects with dynamic user/domain keys (e.g., product variant `attributes`), pass `preserveTransformKeys` in `api.*` options so `transformKeys` does not rewrite those keys.
6. **No Speculative Dependencies**:
   - Do not install new packages unless strictly required and compatible with React 19 / Next.js 16.
7. **Semantic Breakpoints Only**:
   - Never hardcode pixel breakpoints or use raw Tailwind responsive prefixes (`xs:`, `sm:`, `md:`, `lg:`, `xl:`, `2xl:`). Always use the semantic classes (`mobile-lg:`, `tablet-sm:`, `tablet:`, `laptop:`, `desktop:`, `wide:`) and `BREAKPOINTS` from `@/core/constants/breakpoints`. To change thresholds, edit `src/core/constants/breakpoints.json` and run `pnpm breakpoints-sync`.
8. **Type Checks & Conditionals (`@sindresorhus/is`)**:
   - Prefer `@sindresorhus/is` guards (e.g. `isNull`, `isUndefined`, `isNullOrUndefined`, `isEmptyString`, `isNumber`, `isPositiveNumber`, `isString`, `isObject`) over manual ad-hoc `typeof` / `null` / `undefined` checks when writing conditionals.
