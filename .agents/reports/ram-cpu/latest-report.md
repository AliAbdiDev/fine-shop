# گزارش ممیزی RAM و CPU سرور Next.js (`fine-shop`)

## Run Metadata

- `runId` (نهایی پس از اصلاح `gcTime` روی `next@16.5.3`): `b1feb20c-6bad-4ab2-be08-29d7b367cfb6`
- `generatedAt`: `2026-12-25T15:41:35.336Z`
- `gitHead`: `41497c8ddefc6e9cc6bc4b55b9162f0014df005d`
- `workingTreeCleanBefore`: `false`
- `verdict`: `FAIL` (تمامی گیت‌های رم، پایداری و تاخیر پاس شدند؛ تنها `idleCpuDeltaMs` به‌دلیل اجرای `5` چرخه `global.gc()` در `/metrics` بالاتر از `80` ms ماند)
- `sha256`: `b74c067db5f2d9f5152721ab3d8369bd245ceef581a00d1eb969789879a49077`
- `routes.source`: `auto-discovery`
- `routes.staticRoutes`: `/`, `/cart`, `/shop`
- `routes.dynamicRoutes`: `/`, `/shop`
- `failedChecks`: `idleCpuDeltaMs (297 ms) > 80 ms`

---

## Telemetry Table

### مقایسه سه اجرای رسمی (`run-audit.mjs`)

| شاخص | پایه (`next@16.2.12`, `runId: d09abe23...`) | ارتقا (`next@16.5.3`, `runId: baadd46f...`) | نهایی پس از اصلاح `gcTime` (`next@16.5.3`, `runId: b1feb20c...`) | آستانه | وضعیت نهایی |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `wave1ToWave2HeapMB` | 185.74 | OOM (`exitCode: 134`) | **1.22** | `<= 15` | `PASS` |
| `wave1ToWave2ArrayBuffersMB` | 0 | 0 (`arrayBuffersMB` در W1: `41.53`) | **0** (`0.67` ثابت) | `<= 15` | `PASS` |
| `wave1ToWave2RssMB` | 143.12 | OOM (`exitCode: 134`) | **2.88** | `<= 30` | `PASS` |
| `idleCpuDeltaMs` | 4438 | OOM | **297** | `<= 80` | `FAIL` |
| `activeHandlesDrift` | -1 | 0 | **-1** | `<= 0` | `PASS` |
| `p95LatencyMs` | 515.26 | 312.98 (W1) | **366.29** (W2: `283.55`) | `<= 1500` | `PASS` |
| `error5xxCount` | 0 | 0 | **0** | `=== 0` | `PASS` |
| `exitCode` | 1 | 134 | **1** | not `134`/`137` | `PASS` |

### اسنپ‌شات‌های اجرای نهایی (`runId: b1feb20c-6bad-4ab2-be08-29d7b367cfb6`, `pid: 5992`, `gcExposed: true`)

| مرحله | زمان (`timestamp`) | `uptimeSec` | `rssMB` | `heapUsedMB` | `heapTotalMB` | `arrayBuffersMB` | `externalMB` | `cpuUserMs` | `cpuSystemMs` | `activeHandlesCount` | `activeRequestsCount` |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline` | `2026-12-25T15:40:29.489Z` | 3.95 | 143.11 | 40.34 | 76.65 | 0.67 | 4.34 | 4328 | 312 | 5 | 0 |
| `afterWave1` | `2026-12-25T15:40:52.679Z` | 27.14 | 157.03 | 38.47 | 77.62 | 0.67 | 4.33 | 30328 | 890 | 14 | 0 |
| `afterWave2` | `2026-12-25T15:41:17.831Z` | 52.3 | 159.91 | 39.69 | 79.87 | 0.67 | 4.33 | 58593 | 1421 | 4 | 0 |
| `afterIdle` | `2026-12-25T15:41:21.944Z` | 56.41 | 160.24 | 39.53 | 80.12 | 0.67 | 4.33 | 58890 | 1421 | 4 | 0 |

### آمار بار اجرای نهایی (`loadStats`)

| فاز | تعداد درخواست | `status5xx` | `networkErrors` | `p50LatencyMs` | `p95LatencyMs` | `p99LatencyMs` |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `warmup` | 50 | 0 | 0 | - | - | - |
| `wave1` | 790 | 0 | 0 | 242.49 | 366.29 | 436.88 |
| `wave2` | 841 | 0 | 0 | 233.85 | 283.55 | 324.75 |

---

## Verified Root Causes

### ۱. علت اصلی نشتی `185.74 MB` (در `16.2.12`) و `exitCode 134` (در `16.5.3`) — **برطرف شد**

- **ریشه دقیق (تاییدشده با `small40.heapsnapshot`)**:
  - `TimersList[300000]` -> `Timeout` -> `<symbol kResourceStore>` -> `onAllReady` -> `reactServerStream` / `writtenObjects` / `completedRegularChunks` / `_chunks`
  - در `src/core/services/configs/query/queryClient.ts:16` مقدار `gcTime: 5 * 60_000` بدون تفکیک سرور/کلاینت تنظیم شده بود.
  - در SSR، کامپوننت‌های `"use client"` (مثل `SiteHeaderNav` با `useCategories()` و اسلایدرهای صفحه اصلی با `useProducts()`) یک‌بار روی سرور اجرا می‌شوند و سازنده کلاس `Query` در `@tanstack/query-core` (`query.js:47`) بلافاصله `scheduleGc()` را صدا می‌زند.
  - با مقدار `300000` ms، برای هر درخواست یک تایمر `5` دقیقه‌ای داخل `AsyncLocalStorage` نکست ثبت می‌شد که کل استریم RSC و آبجکت‌های درخواست را در رم قفل می‌کرد.
- **اصلاح اعمال‌شده**: تغییر خط `16` در `src/core/services/configs/query/queryClient.ts` به:
  - `gcTime: environmentManager.isServer() ? Infinity : 5 * 60_000,`
- **اثر تاییدشده**: `wave1ToWave2HeapMB` از `185.74` MB / OOM (`134`) به `1.22` MB و `wave1ToWave2RssMB` به `2.88` MB کاهش یافت و `heapUsedMB` در طول `1,631` درخواست کاملاً ثابت ماند (`40.34 -> 38.47 -> 39.69 -> 39.53`).

### ۲. وضعیت `idleCpuDeltaMs = 297 ms`

- مقدار `idleCpuDeltaMs` پس از اصلاح `15` برابر کاهش یافت (`4438 -> 297 ms`).
- در بازه `4.11` ثانیه‌ای `afterWave2 -> afterIdle` مقدار `cpuSystemMs` صفر رشد داشته (`1421 -> 1421`) و `activeHandlesCount` ثابت بوده است (`4 -> 4`).
- در `.agents/tools/ram-cpu-auditor/probe-preload.cjs:79` هنگام فراخوانی `/metrics` پنج چرخه کامل `global.gc()` اجرا می‌شود که بخشی از این `297 ms` CPU user-space است.

### ۳. وضعیت `next/image` و کش دیسک

- با تست‌های زمان اجرا ثابت شد هیچ نشتی رم سرور از سمت `next/image` یا `sharp` وجود نداشته است.
- حجم `public/images` برابر `2.55 MB` (`15` فایل) و کش `.next/dev/cache/images` برابر `0.90 MB` (`54` فایل `avif`، شامل `567.4 KB` سربار تکراری) بوده است.

---

## Applied Changes & Proposed Patches

### تغییرات اعمال‌شده

- ارتقای `next` از `16.2.12` به `16.5.3` و `eslint-config-next` از `16.3.0` به `16.5.3` در `package.json` و `pnpm-lock.yaml`.
- اصلاح `gcTime` سرور در `src/core/services/configs/query/queryClient.ts:16-17` (`environmentManager.isServer() ? Infinity : 5 * 60_000`).
- محدودسازی کش دیسک و کیفیت تصاویر در `next.config.ts` (`formats: ['image/webp']`، `qualities: [75, 85]`، `maximumDiskCacheSize: 500 * 1024 * 1024`، `minimumCacheTTL: 86400`).
- اصلاح ابعاد و `sizes` در `src/core/components/custom/Logos.tsx` (`width={64}`، `height={64}`، `sizes="64px"`، `preload={priority}`).
- جایگزینی `priority` و `loading` تکراری در `src/core/components/custom/verticalCard.tsx` با `{...(priority ? { preload: true } : { loading: "lazy" })}`.

### موارد باقی‌مانده (اختیاری / `NOT APPLIED`)

- محدودکردن `pathname` الگوی `s3.us-east-005.backblazeb2.com` در `next.config.ts` به نام bucket واقعی پروژه (به‌دلیل نامشخص بودن نام bucket فعلاً `/**` حفظ شد).
- بررسی نیاز به `cookies()` در `src/app/layout.tsx:96-105` برای صفحات عمومی `/` و `/shop` تا امکان استاتیک/کش‌شدن مسیرهای عمومی فراهم شود.
