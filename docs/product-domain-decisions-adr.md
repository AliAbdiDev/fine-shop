# گزارش تصمیمات دامنه محصول و سوابق تصمیم معماری (ADR)

این سند خلاصه تصمیمات نهایی دامنه محصول، تصمیمات معماری زیرساخت آزمون واحد فاز یک و فهرست پرونده‌های آزمون را در پروژه [fine-shop](file:///j:/dev/projects/fine-shop) مستند می‌کند.

## خلاصه مدیریتی

زیرساخت آزمون واحد دامنه محصول در محیط خالص `node` با ابزار Vitest راه‌اندازی شد و تمامی ۵۸ آزمون در ۵ پرونده آزمون با موفقیت اجرا شدند.

- دامنه اجرا: پوشش منطق اعتبارسنجی ترکیب‌ها، نگاشت قرارداد محصول، مدیریت ویژگی‌ها و یکتاسازی رنگ‌ها بدون نیاز به مرورگر یا رندر رابط کاربری انجام شد.
- پرونده‌های آزمون هدف: هر ۵ پرونده آزمون مطابق قوانین دامنه و مرزهای معماری پروژه در [AGENTS.md](file:///j:/dev/projects/fine-shop/AGENTS.md) پیاده‌سازی و راستی‌آزمایی شدند.

## بخش اول: تصمیمات دامنه محصول

1. یکتایی ترکیبی `(attributes, colorId)` و خطای تکراری در حالت ویژگی‌دار در برابر حالت فقط‌رنگ

- امضای یکتا: تابع `getVariantSignature` در [variant-utils.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-variants-section/variant-utils.ts) امضای ترکیب را مستقل از ترتیب کلیدهای ویژگی می‌سازد و مقادیر خالی، رنگ نامشخص و ویژگی‌های قدیمی خارج از `attributeList` را نادیده می‌گیرد.
- تفکیک خطای تکراری: هنگام وجود ویژگی در محصول (`hasAttributes`) خطای `DUPLICATE_VARIANT_ERROR` روی فیلد `attributes` و در حالت فقط‌رنگ روی فیلد `color` ثبت می‌شود.
- ترکیب هم‌ویژگی: تکرار یک مجموعه ویژگی با رنگ‌های متفاوت مجاز است و فقط تکرار هم‌زمان ویژگی و رنگ مسدود می‌شود.

2. الزامی‌بودن ویژگی و رنگ در صورت تعریف در `attributeList` و `colorList`

- الزام ویژگی: هنگامی که `attributeList` غیرتهی باشد، هر ترکیب باید دست‌کم یک مقدار معتبر از ویژگی‌های تعریف‌شده داشته باشد.
- الزام رنگ: هنگامی که `colorList` غیرتهی باشد، انتخاب رنگ معتبر و موجود در فهرست رنگ‌های محصول الزامی است.
- حالت ترکیبی: در محصول دارای هر دو فهرست ویژگی و رنگ، نبود هر یک به صورت مستقل روی همان فیلد خطا می‌دهد.

3. محدودیت ۱ ترکیب برای محصول ساده (بدون ویژگی و رنگ)

- الزام حداقل ترکیب: در محصول ساده بدون ویژگی و رنگ، آرایه خالی ترکیب‌ها با `rootError` رد می‌شود.
- سقف تک‌ردیفی: برای محصول ساده دقیقاً یک ترکیب مجاز است و افزودن ترکیب دوم با خطای ریشه‌ای متوقف می‌شود.

4. بازه درصد تخفیف (`1..100` صحیح، خالی = `null`، `100%` = `"0"`، رد `0` و تخفیف بی‌اثر)

- بازه مجاز: درصد تخفیف اختیاری است و در صورت ورود باید عدد صحیح بین ۱ تا ۱۰۰ باشد؛ مقادیر `0`، منفی، بیش از ۱۰۰ و اعشاری رد می‌شوند.
- مقدار خالی و درصد نامعتبر: نبود تخفیف یا رشته خالی در [mappers.ts](file:///j:/dev/projects/fine-shop/src/core/contracts/product/mappers.ts) به `discountedPrice: null` نگاشت می‌شود و درصد نامعتبر نیز `null` برمی‌گرداند.
- تخفیف صددرصدی و بی‌اثر: درصد `100%` خروجی رشته‌ای `"0"` می‌سازد و اگر رندکردن تخفیف قیمت نهایی را برابر یا بیشتر از قیمت پایه نگه دارد، ردیف رد و در نگاشت به `null` تبدیل می‌شود.

5. سقف `MAX_PRODUCT_ATTRIBUTES = 20`، ادغام ویژگی و `dedupeColorList`

- سقف ویژگی: ثابت `MAX_PRODUCT_ATTRIBUTES = 20` در [schema.ts](file:///j:/dev/projects/fine-shop/src/core/contracts/product/schema.ts) حداکثر ۲۰ ویژگی داینامیک را مجاز می‌داند و مورد بیست‌ویکم را رد می‌کند.
- ادغام و حذف خودکار: توابع [attribute-utils.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-attributes-section/attribute-utils.ts) هنگام افزودن کلید تکراری، مقادیر را بر اساس `value` یکتاسازی و ادغام می‌کنند و با حذف آخرین مقدار، ویژگی والد را خودکار حذف می‌کنند.
- یکتاسازی رنگ‌ها: تابع `dedupeColorList` در [color-utils.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-colors-section/color-utils.ts) رنگ‌های تکراری را بر اساس `value` و `id` با حفظ اولین رخداد و بدون تغییر آرایه ورودی حذف می‌کند.

6. نبود منطق جایگزین `defaultVariant` یا `pickDefaultVariant`

- انتخاب صریح ترکیب: در جریان ثبت و قرارداد محصول هیچ سازوکار جایگزین پیش‌فرض مانند `defaultVariant` یا `pickDefaultVariant` وجود ندارد و تمام ترکیب‌ها باید صریحاً وارد و اعتبارسنجی شوند.

7. منطق سه‌شاخه `resolveVariantSubmission` و جابه‌جایی `touchedRows` هنگام حذف ردیف

- شاخه اول (فهرست خالی): تابع `resolveVariantSubmission` در [useProductPageHooks.tsx](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/useProductPageHooks.tsx) در نبود ترکیب ثبت‌شده، پیش‌نویس را اعتبارسنجی کرده و در صورت صحت با پاکسازی کلیدهای قدیمی به عنوان اولین ترکیب ثبت می‌کند.
- شاخه دوم (فهرست غیرتهی و پیش‌نویس دارای ورودی): در صورت ناقص یا تکراری‌بودن پیش‌نویس خطای `incompleteDraft` و `showDraftErrors` فعال می‌شود و در صورت تکمیل‌بودن پیش‌نویس، خطای `unaddedDraft` برای لزوم افزودن با دکمه مثبت برگردانده می‌شود.
- شاخه سوم (فهرست غیرتهی و پیش‌نویس خالی یا فقط دارای کلید قدیمی): ترکیب‌های ثبت‌شده اعتبارسنجی می‌شوند و در صورت خطا `showAllErrors` فعال می‌شود.
- همگام‌سازی وضعیت لمس ردیف: متد `shiftTouchedOnRemove` در [variants-validation-store.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-variants-section/variants-validation-store.ts) پس از حذف هر ردیف، اندیس ردیف‌های بعدی در `touchedRows` را یک واحد به پایین جابه‌جا می‌کند.

## بخش دوم: تصمیمات معماری (ADR)

### تصمیم معماری اول (ADR-01): انتخاب Vitest در محیط خالص `node`

- زمینه: هدف فاز یک بررسی قوانین خالص دامنه محصول با حداکثر سرعت و بدون سربار شبیه‌سازی مرورگر بود.
- تصمیم: تنها بسته `vitest` به `devDependencies` اضافه شد و محیط اجرا روی `node` در [vitest.config.ts](file:///j:/dev/projects/fine-shop/vitest.config.ts) تنظیم گردید.
- پیامد: ابزارهای `jsdom`، RTL، Playwright و MSW در این فاز نصب نشدند تا تمرکز روی آزمون‌های سریع و ایزوله واحد باقی بماند.

### تصمیم معماری دوم (ADR-02): جداسازی الگوی `src/**/*.test.ts` و نام‌گذاری اسکریپت‌ها

- زمینه: پروژه از پیش دارای اسکریپت [sync-breakpoints.test.mjs](file:///j:/dev/projects/fine-shop/scripts/sync-breakpoints.test.mjs) خارج از پوشه `src` است و اسکریپت‌های [package.json](file:///j:/dev/projects/fine-shop/package.json) از خط تیره استفاده می‌کنند.
- تصمیم: الگوی `include` در [vitest.config.ts](file:///j:/dev/projects/fine-shop/vitest.config.ts) به `src/**/*.test.ts` محدود شد و اسکریپت‌های `"test": "vitest run"` و `"test-watch": "vitest"` با خط تیره تعریف شدند.
- پیامد: آزمون‌های زیرساختی پوشه `scripts` با اجرای Vitest تداخل ندارند و قرارداد نام‌گذاری اسکریپت‌های پروژه حفظ می‌شود.

### تصمیم معماری سوم (ADR-03): شبیه‌سازی سبک ایمپورت‌های بالای `useProductPageHooks.tsx` با `vi.mock`

- زمینه: تابع خالص `resolveVariantSubmission` در فایل [useProductPageHooks.tsx](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/useProductPageHooks.tsx) قرار دارد که در سطح بالای فایل به Next.js، نوتیفیکیشن و هوک‌های کوئری وابسته است.
- تصمیم: به جای بازطراحی کد پروداکشن، در [variant-submission.test.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/variant-submission.test.ts) ماژول‌های `next/navigation`، `notify`، `categories-queries` و `products-queries` با `vi.mock` جایگزین شدند و استور در `beforeEach` بازنشانی شد.
- پیامد: رفتار واقعی منطق ارسال ترکیب بدون تغییر در کد تولیدی و بدون نیاز به محیط رندر ری‌اکت آزموده شد.

### تصمیم معماری چهارم (ADR-04): رعایت مرز معماری `contracts/product` بدون وابستگی به `features`

- زمینه: قوانین [eslint.config.mjs](file:///j:/dev/projects/fine-shop/eslint.config.mjs) واردکردن ماژول‌های `features` به لایه `core` را مجاز نمی‌دانند.
- تصمیم: پرونده [mappers.test.ts](file:///j:/dev/projects/fine-shop/src/core/contracts/product/mappers.test.ts) تنها به ماژول‌های هم‌لایه `mappers`، `schema` و `types` درون `src/core/contracts/product` تکیه دارد.
- پیامد: مرزهای لایه‌ای پروژه رعایت شده و کنترل ESLint بدون خطای وابستگی معماری عبور می‌کند.

### تصمیم معماری پنجم (ADR-05): محدوده کنارگذاشته‌شده در فاز یک

- حذف نرم: موضوع Soft Delete خارج از محدوده این فاز نگه داشته شد.
- خطای پیشین تصاویر: دو خطای پیشین `images` در خطوط ۲۰۰ و ۲۱۵ پرونده [useProductPageHooks.tsx](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/useProductPageHooks.tsx) دست‌نخورده باقی ماندند.
- چک تکراری اسکیما: اعتبارسنجی تکراری به [schema.ts](file:///j:/dev/projects/fine-shop/src/core/contracts/product/schema.ts) افزوده نشد تا قرارداد موجود تغییر نکند.

## بخش سوم: فهرست فایل‌ها و نتیجه راستی‌آزمایی

- پیکربندی Vitest: فایل [vitest.config.ts](file:///j:/dev/projects/fine-shop/vitest.config.ts) محیط `node` و نگاشت `@` به `./src` را تعریف می‌کند.
- اسکریپت‌ها و وابستگی‌ها: فایل [package.json](file:///j:/dev/projects/fine-shop/package.json) شامل `vitest` و اسکریپت‌های `test` و `test-watch` است.
- آزمون ابزارهای ترکیب: فایل [variant-utils.test.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-variants-section/variant-utils.test.ts) با ۲۵ سناریوی موفق اجرا شد.
- آزمون ارسال ترکیب: فایل [variant-submission.test.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/variant-submission.test.ts) با ۱۲ سناریوی موفق اجرا شد.
- آزمون نگاشت‌های محصول: فایل [mappers.test.ts](file:///j:/dev/projects/fine-shop/src/core/contracts/product/mappers.test.ts) با ۹ سناریوی موفق اجرا شد.
- آزمون مدیریت ویژگی‌ها: فایل [attribute-utils.test.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-attributes-section/attribute-utils.test.ts) با ۷ سناریوی موفق اجرا شد.
- آزمون یکتاسازی رنگ‌ها: فایل [color-utils.test.ts](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/product-colors-section/color-utils.test.ts) با ۵ سناریوی موفق اجرا شد.
- نتیجه نهایی اجرای آزمون‌ها: دستور `pnpm test` هر ۵ پرونده آزمون و مجموع ۵۸ مورد از ۵۸ مورد (`58/58`) را با موفقیت کامل اجرا کرد.
