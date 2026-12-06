# مستندات لایه پیکربندی شبکه و کش (`src/core/services/configs`)

این دایرکتوری هسته ارتباط با شبکه (`axios`)، نگاشت قرارداد بک‌اند/فرانت‌اند (`fetcher`) و تنظیمات `TanStack Query` (`query`) را برای کل پروژه فراهم می‌کند و به‌گونه‌ای طراحی شده است که هم در مرورگر (`"use client"`)، هم در `Server Actions` (`"use server"`) و هم در کش سروری (`"use cache"`) بدون خطا اجرا شود.

---

## ساختار فایل‌ها

```text
src/core/services/configs/
├── api.ts                         # ساخت axiosInstance، interceptorها و نمونه نهایی api
├── fetcher/
│   ├── README.md                  # خلاصه فلسفه جداسازی Contract و Client
│   ├── fetcher.ts                 # تابع createApi و متدهای get/post/put/patch/delete
│   ├── fetcher.types.ts           # تایپ گزینه‌های درخواست بر پایه AxiosRequestConfig
│   ├── adapters.ts                # آداپتورهای contractToClient و errorToClient
│   ├── helper.ts                  # توابع کمکی خالص (isPlainData، shouldTransform، readToken)
│   ├── unwrap.ts                  # تابع unwrap و ساخت خطای ApiClientError
│   └── types/
│       ├── client.types.ts        # ساختار خروجی و خطای سمت فرانت‌اند (مستقل از بک‌اند)
│       └── contract.types.ts      # ساختار قرارداد خام پاسخ‌های بک‌اند (مستقل از کلاینت)
└── query/
    ├── queryClient.ts             # ساخت QueryClient، کش و مدیریت سراسری خطا/موفقیت toast
    └── QueryProvider.tsx          # ارائه‌دهنده QueryClientProvider در کلاینت
```

---

## معماری و جهت وابستگی (Top-Down DAG)

وابستگی ماژول‌ها در این دایرکتوری کاملاً یک‌طرفه (از بالا به پایین) و بدون چرخه طراحی شده است:

```text
Level 3 (Composition Root): api.ts
   │  imports: fetcher.ts, adapters.ts, helper.ts
   ▼
Level 2 (Result Wrapper):   fetcher.ts
   │  imports: adapters.ts, fetcher.types.ts, client.types.ts
   ▼
Level 1 (Adapters & Error): adapters.ts, unwrap.ts
   │  imports: helper.ts, client.types.ts, contract.types.ts, error-messages.ts
   ▼
Level 0 (Pure Types):       client.types.ts, contract.types.ts, fetcher.types.ts, helper.ts
```

- فایل‌های `client.types.ts` و `contract.types.ts` هیچ وابستگی به یکدیگر ندارند؛ تبدیل میان این دو فقط در لایه `adapters.ts` انجام می‌شود.
- ماژول `fetcher.ts` فقط مسئول اجرای درخواست روی `AxiosInstance` و برگرداندن `ApiResult<TResponse>` است و اطلاعی از هدرهای `Authorization`، `ErrorEnvelope` بک‌اند یا لاگ‌های توسعه ندارد.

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
    Camel --> Adapt["adapter(raw) or contractToClient(raw, params)"]
    Adapt --> Ok["Return ApiSuccess<TResponse>"]
    Axios -->|"axios.isCancel"| Cancel["Return ApiFailure with isCanceled: true"]
    Axios -->|"4xx / 5xx / Network"| ErrAdapt["errorToClient(status, body, err)"]
    ErrAdapt --> Fail["Return ApiFailure"]
```

### جزئیات تنظیمات در `api.ts`
- **`baseURL`**: مقدار `NEXT_PUBLIC_API_BASE_URL` (بدون اسلش انتهایی) به علاوه `/api`.
- **`timeout`**: پیش‌فرض `90_000` میلی‌ثانیه (قابل بازنویسی در هر درخواست).
- **`paramsSerializer: { indexes: null }`**: آرایه‌های query را به‌جای `key[]=a&key[]=b` به‌صورت استاندارد `key=a&key=b` ارسال می‌کند.
- **تبدیل کلیدها (`transformKeys`)**: در حالت پیش‌فرض کلیدهای `data` (آبجکت، آرایه، `FormData` و `URLSearchParams`) و `params` به `snake_case` و کلیدهای پاسخ `2xx` به `camelCase` تبدیل می‌شوند. با پاس‌دادن `skipTransform: true` می‌توان این تبدیل را برای یک درخواست غیرفعال کرد.
- **ارسال `FormData`**: هدر `Content-Type` هنگام وجود `FormData` حذف می‌شود تا مرورگر یا Node.js مقدار `multipart/form-data; boundary=...` را به‌صورت خودکار تولید کند.
- **لاگ محیط توسعه**: لاگ‌های `[api:success]` و `[api:error]` فقط در `NODE_ENV === "development"` ثبت می‌شوند و خطاهای لغو درخواست (`axios.isCancel`) لاگ خطا تولید نمی‌کنند.

---

## قرارداد خروجی، خطاها و `unwrap`

متدهای `api` هرگز exception پرتاب نمی‌کنند و همیشه `Promise<ApiResult<TResponse>>` برمی‌گردانند:

- **موفقیت (`ApiSuccess<TResponse>`)**: شامل `ok: true`، `status`، `statusText`، `data` و در پاسخ‌های صفحه‌بندی‌شده `meta: PaginationMeta`.
- **شکست (`ApiFailure`)**: شامل `ok: false`، `status`، `statusText` و `error: ApiError`.
- **تبدیل در `adapters.ts`**:
  - `contractToClient`: پاسخ‌های صفحه‌بندی‌شده بک‌اند (`{ count, page, pageSize, totalPages, results }`) را به `{ data: results, meta }` باز می‌کند و سایر پاسخ‌ها را مستقیم برمی‌گرداند.
  - `errorToClient`: تمام ساختارهای مختلف `error.details` در بک‌اند (آبجکت `{ field: string }`، آبجکت `{ field: string[] }` یا آرایه `string[]`) را به ساختار یکنواخت کلاینت `Record<string, string[]> | null` نرمال‌سازی می‌کند.
- **پرتاب در `TanStack Query` (`unwrap.ts`)**:
  - در هوک‌های کلاینت (`*-queries.ts`) از `unwrap(await ...)` استفاده می‌شود؛ در صورت `!res.ok` یک `Error` با نام `ApiClientError` و فیلدهای `ApiError` (`code`, `status`, `details`, `raw`, `isCanceled`) پرتاب می‌شود.
  - در `Server Actions` و `"use cache"` مستقیماً `res.ok` بررسی می‌شود تا از خطای سریال‌سازی Error در مرز سرور جلوگیری شود.

---

## لایه `TanStack Query` (`query/queryClient.ts` و `QueryProvider.tsx`)

- تنظیمات پیش‌فرض کوئری‌ها: `staleTime: 60_000`، `gcTime: 5 * 60_000`، `retry: 1` و `refetchOnWindowFocus: false`.
- **مدیریت متمرکز Toast در `QueryCache` و `MutationCache`**:
  - در خطای کوئری‌ها و میوتیشن‌ها ابتدا `meta.toastMessage?.(error)` بررسی می‌شود و در نبود پیام سفارشی، `notify.error(error)` فراخوانی می‌شود (خطاهای دارای `isCanceled: true` در `notify.error` نادیده گرفته می‌شوند).
  - در موفقیت میوتیشن‌ها بر اساس `meta.successToast` (`false` برای سکوت، `string` یا تابع) پیام موفقیت نمایش داده می‌شود.
- `getQueryClient()` در سرور با `React.cache` ایزوله می‌شود تا بین درخواست‌های کاربران اشتراک کش ایجاد نشود و در مرورگر به‌صورت singleton نگه داشته می‌شود.

---

## راهنمای استفاده در دامنه‌ها

تمام متدهای `api` فقط **یک پارامتر ژنریک (`TResponse`)** می‌پذیرند که نوع داده خروجی کلاینت (`ApiSuccess<TResponse>['data']`) را مشخص می‌کند:

```ts
// GET request with query params and AbortSignal
export function fetchProducts(params: ListParams, options?: RequestOptions) {
  return api.get<ProductList>("/product/", { ...options, params });
}

// POST FormData with auth token and upload progress
export function createProduct(
  payload: FormData,
  token?: string | null,
  options?: RequestOptions,
) {
  return api.post<ProductDetail>("/product/", payload, {
    timeout: 120_000,
    ...options,
    token,
  });
}

// DELETE request with optional request body via `data`
export function deleteProduct(
  id: EntityId,
  token?: string | null,
  options?: DeleteRequestOptions,
) {
  return api.delete<ProductDetail>(`/product/${id}/`, {
    ...options,
    token,
  });
}

// Custom adapter for transforming non-standard backend responses
export function fetchCustomEndpoint(options?: RequestOptions) {
  return api.get<MyClientType>("/custom/", {
    ...options,
    adapter: (raw) => ({ data: raw as MyClientType }),
  });
}
```
