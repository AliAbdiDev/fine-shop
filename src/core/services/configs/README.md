# مستندات لایه پیکربندی شبکه و کش (`src/core/services/configs`)

این دایرکتوری هسته ارتباط با شبکه (`axios`)، نرمال‌سازی خطا (`error`)، رپر درخواست (`fetcher`) و تنظیمات `TanStack Query` (`query`) را برای کل پروژه فراهم می‌کند و به‌گونه‌ای طراحی شده است که هم در مرورگر (`"use client"`)، هم در `Server Actions` (`"use server"`) و هم در کش سروری (`"use cache"`) بدون خطا اجرا شود.

---

## ساختار فایل‌ها

```text
src/core/services/configs/
├── api.ts                         # ساخت axiosInstance، interceptorها و نمونه نهایی api
├── error/
│   ├── normalizeError.ts          # ماژول مستقل نرمال‌سازی خطاهای شبکه، لغو و ErrorEnvelope بک‌اند
│   └── normalizeError.test.ts     # تست‌های واحد normalizeApiError
├── fetcher/
│   ├── fetcher.ts                 # تابع createApi و متدهای get/post/put/patch/delete
│   ├── fetcher.types.ts           # تایپ گزینه‌های درخواست بر پایه AxiosRequestConfig
│   ├── helper.ts                  # توابع کمکی خالص (isPlainData، shouldTransform، readToken)
│   ├── unwrap.ts                  # تابع unwrap، گارد isApiClientError و ساخت ApiClientError
│   └── types/
│       ├── client.types.ts        # ساختار ApiResult، ApiSuccess، ApiFailure و ApiError
│       └── contract.types.ts      # قراردادهای خام بک‌اند (PaginatedResponse، ErrorEnvelope)
└── query/
    ├── queryClient.ts             # ساخت QueryClient، کش و مدیریت سراسری toast در MutationCache
    └── QueryProvider.tsx          # ارائه‌دهنده QueryClientProvider در کلاینت
```

---

## معماری و جهت وابستگی (Top-Down DAG)

وابستگی ماژول‌ها در این دایرکتوری کاملاً یک‌طرفه (از بالا به پایین) و بدون چرخه طراحی شده است:

```text
Level 3 (Composition Root): api.ts
   │  imports: fetcher.ts, unwrap.ts, helper.ts, error/normalizeError.ts
   ▼
Level 2 (Result Wrapper):   fetcher.ts
   │  imports: unwrap.ts, fetcher.types.ts, client.types.ts
   ▼
Level 1 (Error & Helpers):  error/normalizeError.ts, unwrap.ts, helper.ts
   │  imports: client.types.ts, contract.types.ts, error-messages.ts
   ▼
Level 0 (Pure Types):       client.types.ts, contract.types.ts, fetcher.types.ts
```

- ماژول `fetcher.ts` هیچ شناختی از ساختار `ErrorEnvelope` بک‌اند یا پاکت پاسخ‌ها ندارد؛ پاسخ `2xx` را مستقیم (یا `null` در وضعیت `204`) داخل `ApiSuccess<TResponse>` برمی‌گرداند.
- ماژول مستقل `error/normalizeError.ts` مسئول تبدیل خطاهای شبکه، لغو درخواست و `ErrorEnvelope` بک‌اند به `ApiError` است و در response error interceptor داخل `api.ts` فراخوانی می‌شود.

---

## چرخه درخواست و پاسخ (`api.ts` و `fetcher.ts`)

```mermaid
flowchart TD
    Call["api.get / post / put / patch / delete"] --> Wrapper["fetcher.ts (createApi)"]
    Wrapper --> ReqInt["api.ts Request Interceptor"]
    ReqInt -->|"readToken"| Auth["Set Authorization Bearer header"]
    Auth -->|"shouldTransform"| Snake["transformKeys(data & params, 'snake')"]
    Snake -->|"data instanceof FormData"| Boundary["Delete Content-Type for multipart boundary"]
    Boundary --> Axios["Axios Request (XHR / Node http)"]
    Axios -->|"2xx & shouldTransform & isPlainData"| Camel["transformKeys(response.data, 'camel')"]
    Camel --> Ok["fetcher.ts: Return ApiSuccess<TResponse> (raw response.data)"]
    Axios -->|"Error / Cancel"| ErrInt["api.ts Error Interceptor: createApiError(normalizeApiError(err))"]
    ErrInt --> Fail["fetcher.ts: Extract ApiError -> Return ApiFailure"]
```

### جزئیات تنظیمات در `api.ts`

- **`baseURL`**: مقدار `NEXT_PUBLIC_API_BASE_URL` (بدون اسلش انتهایی) به علاوه `/api`.
- **`timeout`**: پیش‌فرض `90_000` میلی‌ثانیه (قابل بازنویسی در هر درخواست).
- **`paramsSerializer: { indexes: null }`**: آرایه‌های query را به‌جای `key[]=a&key[]=b` به‌صورت استاندارد `key=a&key=b` ارسال می‌کند.
- **تبدیل کلیدها (`transformKeys`)**: در حالت پیش‌فرض کلیدهای `data` (آبجکت، آرایه، `FormData` و `URLSearchParams`) و `params` به `snake_case` و کلیدهای پاسخ `2xx` به `camelCase` تبدیل می‌شوند. با پاس‌دادن `skipTransform: true` می‌توان این تبدیل را برای یک درخواست غیرفعال کرد و با `preserveTransformKeys` می‌توان زیرشاخه‌های پویا (مثل `attributes`) را دست‌نخورده نگه داشت.
- **ارسال `FormData`**: هدر `Content-Type` هنگام وجود `FormData` حذف می‌شود تا مرورگر یا Node.js مقدار `multipart/form-data; boundary=...` را به‌صورت خودکار تولید کند.
- **لاگ محیط توسعه**: لاگ‌های `[api:success]` و `[api:error]` فقط در `NODE_ENV === "development"` ثبت می‌شوند و خطاهای لغو درخواست (`axios.isCancel`) لاگ خطا تولید نمی‌کنند.

---

## قرارداد خروجی، خطاها و `unwrap`

متدهای `api` هرگز exception پرتاب نمی‌کنند و همیشه `Promise<ApiResult<TResponse>>` برمی‌گردانند:

- **موفقیت (`ApiSuccess<TResponse>`)**: شامل `ok: true`، `status`، `statusText` و `data` (دقیقاً برابر داده پاسخ بعد از `transformKeys`). برای اندپوینت‌های صفحه‌بندی‌شده از تایپ صریح `PaginatedResponse<T>` (`count`، `page`، `pageSize`، `totalPages`، `results`) به‌عنوان `TResponse` استفاده می‌شود.
- **شکست (`ApiFailure`)**: شامل `ok: false`، `status`، `statusText` و `error: ApiError`.
- **نرمال‌سازی خطا (`error/normalizeError.ts`)**:
  - `normalizeApiError`: خطاهای لغو (`isCanceled: true`)، شبکه (`status: 0`) و ساختار `error.details` بک‌اند (آبجکت `{ field: string }`، آبجکت `{ field: string[] }` یا آرایه `string[]`) را به `ApiError` یکنواخت (`details: Record<string, string[]> | null`) تبدیل می‌کند و در `api.ts` به `ApiClientError` تبدیل و رد می‌شود.
- **پرتاب در `TanStack Query` (`unwrap.ts`)**:
  - در هوک‌های کلاینت (`*-queries.ts`) از `unwrap(await ...)` استفاده می‌شود؛ در صورت `!res.ok` یک `Error` با نام `ApiClientError` و فیلدهای `ApiError` (`code`, `status`, `details`, `raw`, `isCanceled`) و ویژگی `apiError` پرتاب می‌شود.
  - در `Server Actions` و `"use cache"` مستقیماً `res.ok` بررسی می‌شود تا از خطای سریال‌سازی Error در مرز سرور جلوگیری شود.

---

## لایه `TanStack Query` (`query/queryClient.ts` و `QueryProvider.tsx`)

- تنظیمات پیش‌فرض کوئری‌ها: `staleTime: 60_000`، `gcTime: 5 * 60_000`، `retry: 1` و `refetchOnWindowFocus: false`.
- **مدیریت متمرکز Toast در `MutationCache`**:
  - در خطای میوتیشن‌ها ابتدا `mutation.meta?.muteErrorToast` و `mutation.meta?.toastMessage?.(error)` بررسی می‌شود و در نبود پیام سفارشی، `notify.error(error)` فراخوانی می‌شود (خطاهای دارای `isCanceled: true` در `notify.error` نادیده گرفته می‌شوند).
  - در موفقیت میوتیشن‌ها بر اساس `mutation.meta?.successToast` (`false` برای سکوت، `string` یا تابع) پیام موفقیت نمایش داده می‌شود.
- `getQueryClient()` در سرور با `React.cache` ایزوله می‌شود تا بین درخواست‌های کاربران اشتراک کش ایجاد نشود و در مرورگر به‌صورت singleton نگه داشته می‌شود.

---

## راهنمای استفاده در دامنه‌ها

تمام متدهای `api` فقط **یک پارامتر ژنریک (`TResponse`)** می‌پذیرند که نوع دقیق `response.data` را در `ApiSuccess<TResponse>['data']` مشخص می‌کند:

```ts
// GET paginated list with query params and AbortSignal
export function fetchProducts(params: ListParams, options?: RequestOptions) {
  return api.get<PaginatedResponse<ProductListItemResponse>>("/product/", {
    ...options,
    params,
  });
}

// POST FormData with auth token and upload progress
export function createProduct(payload: ProductPayload, token?: string | null, options?: RequestOptions) {
  return api.post<ProductDetailResponse>("/product/", payload, {
    timeout: 120_000,
    ...options,
    token,
  });
}

// DELETE request with optional request body via `data`
export function deleteProduct(id: EntityId, token?: string | null, options?: DeleteRequestOptions) {
  return api.delete<ProductDetailResponse>(`/product/${id}/`, {
    ...options,
    token,
  });
}
```
