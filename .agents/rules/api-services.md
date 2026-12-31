---
trigger: glob
globs: "src/core/services/**, src/core/contracts/**, src/core/validation-schema/**, src/core/utils/helpers.ts"
description: "API transport, error normalization, key casing, domain service layout, TanStack Query caching, and Zod contracts."
---

# API Services, Caching & Domain Contracts

## A. API Transport, Errors & Key Casing
- `src/core/services/configs/fetcher/types/`: `contract.types.ts` (`PaginatedResponse<T>`, `ErrorEnvelope`, `ContractErrorDetails`); `client.types.ts` (non-throwing `ApiResult<T>` = `ApiSuccess<T> | ApiFailure`, `ApiError`, `ApiErrorDetails`).
- `src/core/services/configs/error/normalizeError.ts`: `normalizeApiError` normalizes Axios errors, `isCanceled`, and `ErrorEnvelope` into `ApiError`; wired in `axiosInstance.interceptors.response` (`src/core/services/configs/api.ts`) via `createApiError(normalizeApiError(error))`.
- `fetcher.ts` returns `response.data` (`null` for `204`) with no runtime adapters; type paginated endpoints with `PaginatedResponse<T>`.
- `axiosInstance` (`paramsSerializer: { indexes: null }`, auto `Authorization: Bearer`, removes `Content-Type` for `FormData`) runs `transformKeys` (`src/core/utils/helpers.ts`): outgoing `data`/`params` (`object`, `array`, `FormData`, `URLSearchParams`) -> `snake_case`; incoming `2xx` -> `camelCase`.
- Pass `skipTransform: true` to disable casing, or `preserveTransformKeys` (e.g. `["attributes"]` in `products-api.ts`) for dynamic subtree keys.
- Methods never throw: client `*-queries.ts` calls `unwrap(res)` (throws `ApiClientError`); Server Actions / RSC loaders check `res.ok`.
- Global error toasts (`src/core/services/configs/query/queryClient.ts`): `mutationCache` only (not `queryCache`).

## B. Domain Services & Caching
- Under `src/core/services/domains/<domain>/`, use runtime suffixes (no `client/`/`server/` folders or mixed `index.ts` barrels):
  - `-types.ts` (pure TS, runtime-agnostic)
  - `-keys.ts` (`createKeys` from `src/core/services/shared/keys.ts`)
  - `-api.ts` (pure `api.*`, shared client/RSC, runtime-agnostic)
  - `-queries.ts` (`"use client"`, uses `-api.ts` & `-keys.ts`)
  - `-actions.ts` (`"use server"`, Server Actions)
- Create only needed files: `products/`, `categories/` (`api`, `keys`, `queries`, `types`); `users/` (`api`, `keys`, `queries`); `auth/`, `cart/` (`actions`, `api`, `keys`, `queries`, `types`); `profile/` (`actions`, `api`, `keys`, `queries`).
- Auth/profile actions store profile in `httpOnly` `user-profile` cookie (`cookieOptions` in `src/core/services/shared/cookies.ts`).
- Invalidate mutations via `queryClient.invalidateQueries({ queryKey: productKeys.lists() })`. Long-lived caches use `staleTime: Infinity` (`useCategories`, `useColors`, landing sliders via `useProducts`).
- Runtime boundaries enforced by ESLint `import/no-restricted-paths` (`eslint.config.mjs`).

## C. Contracts & Validation
- Complex domain forms: `src/core/contracts/<domain>/` (e.g. `product/`) with `types.ts` (`ProductDetailResponse`, `ProductListItemResponse`, `ProductPayload`, `UpdateProductPayload`), `schema.ts` (`productSchema`, `ProductFormValues`), `mappers.ts` (`productDetailToForm`, `productFormToCreatePayload`, `productFormToUpdatePayload`), `index.ts` barrel.
- Shared/generic Zod schemas: `src/core/validation-schema/` (`misc.ts`, `user.ts`, `address.ts`).
