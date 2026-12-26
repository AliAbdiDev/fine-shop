# راهنمای استفاده از `image-optimizer`

این کتابخانه یک بهینه‌ساز تصویر **کاملاً سمت مرورگر** است که قبل از آپلود فایل، تصاویر را کوچک و فشرده می‌کند تا سرعت آپلود بالاتر برود و حجم مصرفی کمتر شود.

اصل اصلی این کتابخانه این است که **آپلود هیچ‌وقت نباید خراب شود**: اگر تصویر خراب باشد، مرورگر قدیمی باشد، پردازش طول بکشد یا حافظه کم بیاید، بهینه‌سازی به‌سرعت متوقف می‌شود و فایل اصلی دست‌نخورده برگردانده می‌شود.

---

## ۱. قانون طلایی ایمپورت

همیشه فقط از مسیر عمومی `@/lib/image-optimizer` ایمپورت کنید و هیچ‌وقت مستقیم به فایل‌های داخل `core/` یا `runtime/` دست نزنید.

```ts
import {
  OPTIMIZER_PRESETS,
  createImageOptimizer,
  inspectImage,
  optimizeImage,
  optimizeImages,
} from '@/lib/image-optimizer';
```

---

## ۲. شروع سریع (تک فایل)

ساده‌ترین راه برای بهینه‌سازی یک عکس قبل از ارسال به سرور:

```ts
import { optimizeImage } from '@/lib/image-optimizer';

async function handleFileSelect(file: File) {
  const result = await optimizeImage(file, {
    preset: 'product',
    onProgress: (percent) => {
      console.log(`Progress: ${percent}%`);
    },
  });

  // result.file is always safe to upload (optimized file or original fallback).
  const formData = new FormData();
  formData.append('image', result.file);

  if (result.status === 'optimized') {
    console.log(`Saved ${result.metrics.bytesSaved} bytes`);
  } else {
    console.log(`Uploaded original (${result.status}): ${result.reason}`);
  }
}
```

نکته مهم: توابع این کتابخانه **هرگز خطا پرتاب (`throw`) نمی‌کنند**؛ پس لازم نیست برای مدیریت خطای معمول تصویر دورشان `try/catch` بنویسید و همیشه می‌توانید مستقیم `result.file` را آپلود کنید.

نکته درباره `Blob`: اگر به جای `File` یک `Blob` دارید (مثلاً خروجی `canvas.toBlob` یا `fetch`)، اول آن را با یک نام به `File` تبدیل کنید:

```ts
const file = new File([blob], 'photo.png', { type: blob.type });
const result = await optimizeImage(file, { preset: 'avatar' });
```

---

## ۳. معرفی کامل API عمومی

همه توابع، ثابت‌ها و تایپ‌های زیر از `@/lib/image-optimizer` اکسپورت می‌شوند:

### توابع اصلی

| نام تابع | امضای تابع | توضیح کوتاه |
| --- | --- | --- |
| `optimizeImage` | `(file: File, options?: OptimizerOptions) => Promise<OptimizeResult>` | بهینه‌سازی یک فایل با استفاده از نمونه پیش‌فرض (singleton). هرگز `throw` نمی‌کند. |
| `optimizeImages` | `(files: readonly File[], options?: BatchOptimizeOptions) => Promise<OptimizeResult[]>` | بهینه‌سازی چند فایل به صورت **سریال و با حفظ ترتیب ورودی**. خطای کالبک‌ها ایزوله می‌شود و در پایان حافظه WASM را پس از مکث آزاد می‌کند. |
| `inspectImage` | `(file: File) => Promise<ImageInspection>` | خواندن فقط هدر باینری تصویر (تا سقف `512 KB`) بدون دیکد کامل پیکسل‌ها. در محیط سرور/Node با `unreadable: true` برمی‌گردد. |
| `createImageOptimizer` | `(config?: OptimizerConfig) => ImageOptimizerInstance` | ساخت یک نمونه مستقل با چرخه حیات، تنظیمات و Circuit Breaker جداگانه (مناسب کامپوننت‌های React یا تست‌ها). |

### متدهای نمونه مستقل (`ImageOptimizerInstance`)

```ts
const optimizer = createImageOptimizer({
  preset: 'product',
  timeoutMs: 15_000,
});
```

| متد | امضا | کاربرد |
| --- | --- | --- |
| `optimizeImage` | `(file: File, options?: OptimizerOptions) => Promise<OptimizeResult>` | بهینه‌سازی یک تصویر روی همین نمونه |
| `optimizeImages` | `(files: readonly File[], options?: BatchOptimizeOptions) => Promise<OptimizeResult[]>` | بهینه‌سازی دسته‌ای تصاویر روی همین نمونه |
| `inspectImage` | `(file: File) => Promise<ImageInspection>` | بررسی هدر باینری تصویر روی همین نمونه |
| `getCircuitBreakerSnapshot` | `() => CircuitBreakerSnapshot` | مشاهده وضعیت فعلی Circuit Breaker (`CLOSED`، `OPEN` یا `HALF_OPEN`) و تعداد خطاهای پیاپی |
| `resetCircuitBreaker` | `() => void` | ریست امن Circuit Breaker بدون خراب کردن وضعیت کارهای در حال اجرا |
| `dispose` | `() => void` | بستن کامل نمونه، توقف Worker، پاک‌سازی تایمرها و لغو کارهای در صف (فراخوانی چندباره بی‌خطر است) |
| `isDisposed` | `() => boolean` | بررسی اینکه آیا نمونه قبلاً `dispose()` شده است یا نه |

### ثابت `OPTIMIZER_PRESETS`

پریست‌های آماده که روی `OPTIMIZER_PRESETS` در دسترس هستند:

| نام پریست | حداکثر ضلع (`maxDimension`) | کیفیت WebP (`quality`) | کیفیت JPEG جایگزین (`jpegQuality`) | حد حجم رد کردن WebP آماده (`maxOutputBytes`) | `stripMetadata` | `allowJpegFallback` | کاربرد |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| `product` | `1600` پیکسل | `0.82` | `0.85` | `400 KB` | `true` | `true` | عکس محصولات فروشگاه (پیش‌فرض) |
| `avatar` | `512` پیکسل | `0.80` | `0.82` | `120 KB` | `true` | `true` | عکس پروفایل کاربران |
| `thumbnail` | `400` پیکسل | `0.75` | `0.78` | `80 KB` | `true` | `true` | بندانگشتی و پیش‌نمایش کارت‌ها |
| `document` | `2048` پیکسل | `0.88` | `0.88` | `900 KB` | `true` | `true` | اسکرین‌شات و تصاویر دارای متن |

روی دستگاه‌های ضعیف (`low` tier) حداکثر ضلع به‌صورت خودکار به `1280` و روی دستگاه‌های متوسط (`mid` tier) به `2048` محدود می‌شود تا مرورگر کند یا متوقف نشود.

---

## ۴. راهنمای کامل آپشن‌ها

### گزینه‌های هر درخواست (`OptimizerOptions`)

| نام آپشن | نوع | مقدار پیش‌فرض | توضیح |
| --- | --- | :---: | --- |
| `preset` | `PresetName` | `'product'` | انتخاب یکی از `'product' \| 'avatar' \| 'thumbnail' \| 'document'` |
| `maxDimension` | `number` | طبق پریست | بیشترین طول یا عرض مجاز خروجی به پیکسل (در بازه `16` تا `16383` clamp می‌شود) |
| `quality` | `number` | طبق پریست | کیفیت فشرده‌سازی بین `0.1` تا `1.0` (مقادیر خارج از بازه به‌صورت خودکار clamp می‌شوند و روی JPEG جایگزین نیز اعمال می‌شود) |
| `stripMetadata` | `boolean` | `true` | حذف متادیتای EXIF/XMP/ICC با انکد مجدد |
| `allowJpegFallback` | `boolean` | `true` | اگر مرورگر (مثل سافاری بدون WASM) نتواند WebP بسازد و عکس شفافیت (`alpha`) نداشته باشد، اجازه تبدیل صادقانه به JPEG می‌دهد |
| `maxInputBytes` | `number` | `50 MB` (`52_428_800`) | سقف حجم فایل ورودی به بایت |
| `maxDecodeDimension` | `number` | `12_000` (`6_144` در `low`) | سقف طول یا عرض تصویر **ورودی** هنگام دیکد (سقف سخت WebP برابر `16383` است) |
| `maxDecodePixels` | `number` | `50_000_000` (`24_000_000` در `low`) | سقف تعداد کل پیکسل‌های **ورودی** (`width × height`)؛ بوم‌های میانی و خروجی جداگانه به `4096px` و `16MP` (`4MP` در `low`) محدود می‌شوند |
| `maxAspectRatio` | `number` | `20` | سقف نسبت ضلع بزرگ به ضلع کوچک (مثلاً اسکرین‌شات‌های خیلی بلند) |
| `timeoutMs` | `number` | `20_000` (20s) | سقف زمان انتظار در تب فعال؛ وقتی تب در پس‌زمینه (`document.hidden`) است تایمر متوقف می‌شود |
| `signal` | `AbortSignal` | `undefined` | لغو فوری درخواست؛ اگر کار در حال اجرا باشد Worker متوقف می‌شود تا فایل بعدی منتظر نماند |
| `onProgress` | `(percent: number) => void` | `undefined` | کالبک درصد پیشرفت بین `0` تا `100` برای همین فایل |
| `wasmUrl` | `string` | `'/wasm/webp_enc.wasm'` | آدرس فایل WASM غیر-SIMD |
| `wasmSimdUrl` | `string` | `'/wasm/webp_enc_simd.wasm'` | آدرس فایل WASM دارای SIMD |
| `loadWasm` | `WasmLoaderHook` | `undefined` | هوک سفارشی برای بارگذاری باینری WASM (امضا: `(variant: 'simd' \| 'non-simd', defaultUrl: string) => Promise<ArrayBuffer \| Uint8Array \| WebAssembly.Module \| string>`) |

### گزینه‌های پردازش دسته‌ای (`BatchOptimizeOptions`)

شامل تمام فیلدهای `OptimizerOptions` به اضافه دو کالبک زیر:

| نام آپشن | نوع | توضیح |
| --- | --- | --- |
| `onItemComplete` | `(result: OptimizeResult, index: number, total: number) => void` | بلافاصله پس از اتمام هر فایل فراخوانی می‌شود. خطای داخل آن صف را متوقف نمی‌کند. |
| `onBatchProgress` | `(completed: number, total: number) => void` | پیشرفت کل دسته را گزارش می‌دهد. خطای داخل آن صف را متوقف نمی‌کند. |

### گزینه‌های ساخت نمونه مستقل (`OptimizerConfig`)

| نام آپشن | نوع | مقدار پیش‌فرض | توضیح |
| --- | --- | :---: | --- |
| `preset` | `PresetName` | `'product'` | پریست پیش‌فرض این نمونه |
| `timeoutMs` | `number` | `20_000` | تایم‌اوت پیش‌فرض این نمونه |
| `wasmUrl` | `string` | `'/wasm/webp_enc.wasm'` | آدرس پیش‌فرض WASM غیر-SIMD |
| `wasmSimdUrl` | `string` | `'/wasm/webp_enc_simd.wasm'` | آدرس پیش‌فرض WASM با SIMD |
| `loadWasm` | `WasmLoaderHook` | `undefined` | هوک پیش‌فرض بارگذاری WASM روی این نمونه |
| `failureThreshold` | `number` | `3` | تعداد خطاهای پیاپی (`WORKER_FAILED`، `TIMEOUT`، `ENCODE_FAILED`) برای باز شدن Circuit Breaker |
| `cooldownMs` | `number` | `30_000` | مدت توقف (میلی‌ثانیه) در حالت `OPEN` پیش از ارسال یک درخواست تستی (`HALF_OPEN`) |
| `ports` | `Partial<OptimizerPorts>` | پورت‌های مرورگر | تزریق پورت‌های جایگزین (به‌طور عمده برای تست‌های واحد در Node.js) |

---

## ۵. ساختار خروجی و لیست کامل وضعیت‌ها

### `OptimizeResult`

خروجی همیشه یک discriminated union بر اساس `status` است:

- `status: 'optimized'`
  - `file`: فایل بهینه‌شده جدید (`image/webp` یا `image/jpeg`)
  - `format`: `'image/webp' | 'image/jpeg'`
  - `reason`: `null`
  - `metrics.metadataStripped`: همیشه `true`
- `status: 'skipped'`
  - `file`: همان فایل اصلی
  - `reason`: یکی از مقادیر `SkippedReason`
  - `metrics.metadataStripped`: همیشه `false`
- `status: 'fallback'`
  - `file`: همان فایل اصلی
  - `reason`: یکی از مقادیر `FallbackReason`
  - `metrics.metadataStripped`: همیشه `false`

### تمام مقادیر `SkippedReason`

| کد | معنی |
| --- | --- |
| `ALREADY_OPTIMIZED` | فایل از قبل WebP کم‌حجم، در محدوده ابعاد مجاز و بدون متادیتای نیازمند حذف بوده است |
| `ANIMATED_IMAGE` | تصویر متحرک (GIF، APNG، WebP متحرک یا AVIF متحرک) بوده و برای حفظ انیمیشن دست‌نخورده مانده |
| `VECTOR_SVG` | فایل برداری SVG بوده و بدون تبدیل استفاده می‌شود |
| `GENERATION_LOSS_GUARD` | فایل JPEG بسیار کوچک (کمتر از یا مساوی `35 KB`) و بدون متادیتا بوده تا افت کیفیت مکرر رخ ندهد |
| `BLOAT_GUARD` | حجم نسخه انکدشده مساوی یا بیشتر از فایل اصلی بوده؛ بنابراین فایل اصلی حفظ شده است |

### تمام مقادیر `FallbackReason`

| کد | معنی |
| --- | --- |
| `RUNTIME_UNSUPPORTED` | محیط اجرا مرورگر نیست (مثل Node.js / SSR) |
| `INVALID_INPUT` | ورودی تابع یک `File` یا `Blob` معتبر نبوده است (مثلاً `null` یا شیء نامعتبر) |
| `FILE_UNREADABLE` | امکان خواندن فایل وجود نداشته (مثلاً خطای فایل ابری `NotReadableError` یا تایم‌اوت خواندن هدر) |
| `INVALID_IMAGE` | فایل خالی (`0` بایت) یا ساختار باینری آن نامعتبر/غیرتصویری است |
| `UNSUPPORTED_FORMAT` | مرورگر نتوانسته فرمت تصویر (مثل AVIF/BMP در مرورگر قدیمی) را دیکد کند |
| `HEIC_UNSUPPORTED` | مرورگر از دیکد فایل HEIC/HEIF پشتیبانی نمی‌کند (در سشن کش می‌شود) |
| `IMAGE_TOO_LARGE` | حجم فایل، ابعاد یا نسبت تصویر بالاتر از سقف‌های مجاز است |
| `CSP_BLOCKED` | سیاست امنیتی CSP اجازه اجرای WASM یا Worker را نداده است |
| `WASM_DISABLED_LOCKDOWN` | WebAssembly در مرورگر غیرفعال است (مثلاً Safari Lockdown Mode) |
| `WORKER_FAILED` | Web Worker با خطا متوقف شده یا بارگذاری WASM شکست خورده است |
| `TIMEOUT` | زمان پردازش در تب فعال از `timeoutMs` بیشتر شده است |
| `ABORTED` | کاربر یا کد با `AbortSignal` عملیات را لغو کرده است |
| `CIRCUIT_OPEN` | Circuit Breaker پس از چند خطای پیاپی موقتاً باز است و درخواست‌ها مستقیماً عبور داده می‌شوند |
| `OPTIMIZER_DISPOSED` | پس از فراخوانی `dispose()` درخواستی ارسال شده است |
| `DECODE_FAILED` | مرورگر نتوانسته تصویر را دیکد کند |
| `ENCODE_FAILED` | مرحله انکد تصویر با خطا روبه‌رو شده است |
| `SILENT_PNG_PREVENTED` | مرورگر در خروجی WebP به‌صورت مخفی PNG برگردانده و تبدیل جایگزین JPEG هم مجاز یا ممکن نبوده است |

### فیلدهای `EncodeMetrics`

| فیلد | توضیح |
| --- | --- |
| `originalBytes` | حجم فایل ورودی به بایت |
| `optimizedBytes` | حجم فایل خروجی به بایت |
| `bytesSaved` | مقدار صرفه‌جویی (`originalBytes - optimizedBytes`، حداقل `0`) |
| `compressionRatio` | نسبت حجم جدید به قدیم (مثلاً `0.35` یعنی ۶۵٪ کاهش حجم) |
| `originalWidth` / `originalHeight` | ابعاد واقعی پس از اعمال چرخش EXIF (یا `null`) |
| `outputWidth` / `outputHeight` | ابعاد فایل خروجی (یا `null`) |
| `durationMs` | زمان کل پردازش به میلی‌ثانیه |
| `executionPath` | مسیر اجرا: `'worker-canvas' \| 'worker-wasm' \| 'main-thread-webp' \| 'main-thread-jpeg' \| 'passthrough'` |
| `deviceTier` | رده سخت‌افزاری تشخیص داده‌شده: `'low' \| 'mid' \| 'high'` |
| `metadataStripped` | حقیقت صریح: فقط در حالت `optimized` برابر `true` است |
| `usedJpegFallback` | آیا به جای WebP با فرمت صادقانه JPEG ذخیره شده است |
| `degradedReason` | در صورت تنزل مسیر (مثلاً از Worker به ترد اصلی)، دلیل آن |

### فیلدهای `ImageInspection`

خروجی `inspectImage(file)`:
- `format`: `'jpeg' | 'png' | 'webp' | 'gif' | 'bmp' | 'heic' | 'avif' | 'svg' | 'unknown'`
- `mimeType`: MIME واقعی تشخیص داده‌شده از باینری
- `claimedMimeType`: مقدار اعلام‌شده در `file.type`
- `bytesInspected` / `fileSize`: تعداد بایت‌های خوانده‌شده از هدر و حجم کل فایل
- `width` / `height`: ابعاد خام هدر (یا `null`)
- `orientedWidth` / `orientedHeight`: ابعاد پس از لحاظ چرخش EXIF (یا `null`)
- `orientation`: عدد چرخش EXIF (`1` تا `8`)
- `hasAlpha` / `isAnimated` / `isProgressive`: شفافیت، متحرک بودن، و progressive بودن JPEG
- `hasMetadata` / `hasExif` / `hasIcc` / `hasXmp`: وجود انواع متادیتا
- `colorSpace`: `'srgb' | 'display-p3' | 'unknown'`
- `unreadable`: اگر خواندن هدر ممکن نباشد `true` است

### فیلدهای `CircuitBreakerSnapshot`

- `state`: `'CLOSED' | 'OPEN' | 'HALF_OPEN'`
- `consecutiveFailures`: تعداد خطاهای پیاپی
- `openedAt`: زمان باز شدن بر حسب timestamp (یا `null`)
- `halfOpenProbeInFlight`: آیا اکنون یک درخواست تستی در حالت `HALF_OPEN` در حال اجرا است
- `breakerEpoch`: شمارنده نسل برای نادیده گرفتن پاسخ‌های قدیمی پس از `resetCircuitBreaker()`
- `failureThreshold` / `cooldownMs`: آستانه خطا و مدت توقف

---

## ۶. مثال‌های کاربردی

### آپلود چندتایی (Batch)

```ts
import { optimizeImages } from '@/lib/image-optimizer';

async function handleMultipleFiles(files: File[]) {
  const results = await optimizeImages(files, {
    preset: 'product',
    onItemComplete: (result, index, total) => {
      console.log(`Item ${index + 1}/${total}: ${result.status}`);
    },
    onBatchProgress: (completed, total) => {
      console.log(`Batch completed: ${completed}/${total}`);
    },
  });

  return results.map((item) => item.file);
}
```

### لغو عملیات (`AbortSignal`) و استفاده در کامپوننت React

```ts
'use client';

import { useEffect, useRef } from 'react';

import { createImageOptimizer } from '@/lib/image-optimizer';

export function useImageOptimizer() {
  const optimizerRef = useRef<ReturnType<typeof createImageOptimizer> | null>(
    null,
  );
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    optimizerRef.current = createImageOptimizer({ preset: 'product' });
    return () => {
      controllerRef.current?.abort();
      optimizerRef.current?.dispose();
      optimizerRef.current = null;
    };
  }, []);

  const optimize = async (file: File) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    const instance = optimizerRef.current ?? createImageOptimizer();
    optimizerRef.current = instance;

    return instance.optimizeImage(file, { signal: controller.signal });
  };

  return { optimize };
}
```

### بررسی سریع مشخصات بدون دیکد کامل

```ts
import { inspectImage } from '@/lib/image-optimizer';

const info = await inspectImage(file);
console.log(info.format, info.orientedWidth, info.orientedHeight, info.isAnimated);
```

### استفاده در فرم‌های پروژه (`OptimizedImageUpload`)

در همین پروژه، برای ترکیب این کتابخانه با هوک آپلودر موجود (`useImageUpload`)، نمایش انیمیشن موج سبک سمت GPU (غیرفعال روی دستگاه‌های ضعیف) و دریافت پیام‌های آماده فارسی (UX Writing)، از کامپوننت یا هوک `@/core/components/custom/OptimizedImageUpload` استفاده کنید.

---

## ۷. نکات مهم استقرار (Next.js / WASM / CSP)

- فایل‌های انکودر WASM در مسیر `public/wasm/` قرار دارند و به‌صورت خودکار از `/wasm/webp_enc.wasm` و `/wasm/webp_enc_simd.wasm` سرو می‌شوند.
- هیچ پردازش تصویری سمت سرور انجام نمی‌شود؛ ایمپورت کردن پکیج در Server Components کاملاً بی‌خطر است و در صورت فراخوانی در Node فقط با `RUNTIME_UNSUPPORTED` برمی‌گردد.
- در صورت فعال بودن هدر امنیتی CSP در محیط عملیاتی، این دایرکتیوها را اضافه کنید:
  - `script-src 'self' 'wasm-unsafe-eval'`
  - `worker-src 'self'`
  - `connect-src 'self'` (یا دامنه CDN خودتان اگر `wasmUrl`/`wasmSimdUrl` روی دامنه دیگری هستند)

---

## ۸. نکات و محدودیت‌های شناخته‌شده

- عکس‌های رایج گوشی‌های جدید (`16MP` تا `48MP` تا سقف `50_000_000` پیکسل و ضلع `12_000` پیکسل) در دستگاه‌های میان‌رده و قوی پذیرفته و به ابعاد امن (`4096px` / `16MP`) کوچک می‌شوند؛ روی گوشی‌های خیلی ضعیف (`low` tier) سقف ورودی محافظه‌کارانه `24MP` (`6144px`) و سقف بوم میانی/خروجی `4MP` است.
- برای فایل‌های سافاری با حالت Lockdown Mode یا مسدودیت CSP، کتابخانه هیچ‌وقت خروجی مخفی PNG برنمی‌گرداند؛ یا به‌طور صادقانه به JPEG تبدیل می‌کند (اگر عکس بدون شفافیت باشد و `allowJpegFallback` فعال باشد) یا فایل اصلی را برمی‌گرداند.
- در کامپوننت `OptimizedImageUpload`، فایل‌های SVG (چه واقعی و چه تغییرنام‌یافته به `.png`) کلاً رد می‌شوند.

---

## ۹. نقشه کوتاه فایل‌ها

```text
src/lib/image-optimizer/
├── index.ts      # تنها نقطه ورود عمومی (از همین‌جا ایمپورت کنید)
├── types.ts      # تمام تایپ‌ها و قراردادهای خروجی
├── core/         # منطق خالص (بدون هیچ وابستگی به مرورگر)
├── runtime/      # Worker، بارگذاری WASM، Canvas و fallback مرورگر
└── __tests__/    # تست‌های Vitest در محیط Node.js
```
