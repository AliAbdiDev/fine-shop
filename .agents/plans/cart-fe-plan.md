# پلن پیاده‌سازی فرانت‌اند سبد خرید (بخش‌بندی‌شده برای ساب‌ایجنت‌ها)

## هدف و محدوده

هدف این پلن پیاده‌سازی کامل و ایمن تسک‌های فرانت‌اند سبد خرید (`FE-01` تا `FE-08`) مطابق مستندات تاییدشده و قراردادهای واقعی مخزن روی برنچ مجزا با نام `agy/cart-fe` است.
محدوده شامل قرارداد تایپ و خطا، سرویس و اکشن سروری، ماک دستی MSW، ذخیره‌ساز سبک مهمان، همگام‌سازی ورود و تب‌ها، شمارنده هدر، صفحه تک‌صفحه‌ای سبد، ویرایش با تاخیر ۳۰۰ میلی‌ثانیه‌ای، وضعیت ناموجودی و حذف دکمه افزودن از کارت لیست محصول است.
خارج از محدوده شامل تغییر کد بک‌اند، پیاده‌سازی صفحه تسویه‌حساب یا درگاه پرداخت، افزودن دکمه خروج در پروفایل فروشگاه، تغییر تنظیم سراسری `queryClient.ts` و ایجاد فیلد فرضی `defaultVariantId` در قرارداد لیست محصول است.

## نقشه دقیق فایل‌ها

لایه قرارداد و خطا (ایجاد): فایل‌های `types.ts` و `schema.ts` و `constants.ts` و `index.ts` در مسیر `src/core/contracts/cart/` ساخته می‌شوند.
لایه قرارداد و خطا (ویرایش): فایل‌های `src/core/services/error-messages.ts` و `src/core/services/configs/error/normalizeError.ts` برای شش کد جدید و پشتیبانی ایمن از `detail` کنار `details` به‌روزرسانی می‌شوند.
لایه سرویس و کوئری (ایجاد): فایل‌های `cart-types.ts` و `cart-keys.ts` و `cart-api.ts` و `cart-actions.ts` و `cart-queries.ts` در مسیر `src/core/services/domains/cart/` ایجاد می‌شوند.
لایه ماک MSW (ایجاد و ویرایش): فایل `src/core/mocks/configs/cart-handlers.ts` ایجاد و در `src/core/mocks/configs/handlers.ts` قبل از مسیر پیش‌فرض ثبت می‌شود.
لایه وضعیت مهمان (بازنویسی): فایل `src/core/states/cart.ts` با حذف کامل `MOCK_CART_ITEMS` و `seedMockCart` و محاسبات مالی کلاینتی بازنویسی می‌شود.
لایه همگام‌سازی مشترک (ایجاد و ویرایش): فایل‌های `cart-sync-utils.ts` و `useCartController.ts` و `CartAuthSync.tsx` در مسیر `src/core/features/shop/shared/cart-sync/` ایجاد و `CartAuthSync` در `src/app/(shop)/layout.tsx` نصب می‌شود.
لایه هدر و کارت محصول (ویرایش و حذف): فایل `UserActions.tsx` به شمارنده واقعی متصل می‌شود، استفاده از دکمه افزودن در `ProductCard.tsx` حذف و فایل بلااستفاده `AddToCartButton.tsx` پاک می‌شود.
لایه صفحه سبد خرید (ایجاد و ویرایش): فایل‌های `cart-ui-utils.ts` و `useDebouncedCartQuantity.ts` به همراه ریزکامپوننت‌های طرح انتخابی Stitch گزینه یک شامل `CartQuantityStepper.tsx` و `CartInlineAlert.tsx` و `CartColorSwatch.tsx` ساخته شده و `CartEmptyState.tsx` و `CartItemDesktop.tsx` و `CartItemMobile.tsx` و `CartItemList.tsx` و `CartSummary.tsx` و `src/app/(shop)/cart/page.tsx` بازنویسی می‌شوند.
لایه صفحه جزئیات محصول و اعلان (ویرایش): فایل‌های `src/core/utils/cart-toast.tsx` و `src/core/features/shop/product-detail/useProductDetail.ts` با متن رسمی و ارسال `currentQuantity + selectedQuantity` به‌روز می‌شوند.
لایه تست واحد Vitest (ایجاد): فایل‌های تست مجزا کنار هر بخش شامل `cart.test.ts` و `guest-cart.test.ts` و `cart-sync-utils.test.ts` و `cart-ui-utils.test.ts` و `cart-add-utils.test.ts` ساخته می‌شوند.

## هم‌راستایی قراردادها و قوانین پروژه

انواع پایه از `src/core/contracts/product/types.ts` (`ProductImageResponse` و `ProductColorResponse`) و `src/core/types/entities.types.ts` (`EntityId` عددی) بازاستفاده می‌شوند.
ارتباط کاربر لاگین‌شده روی صفحات عمومی از طریق Server Action در `cart-actions.ts` روی کوکی `httpOnly` انجام می‌شود تا صفحات عمومی استاتیک بمانند و ماک سروری MSW در `src/instrumentation.ts` فعال باشد.
پاکت `{ data, meta }` در لایه سرویس/کوئری سبد باز می‌شود، کلید پویا `attributes` با `preserveTransformKeys` حفظ می‌شود و شش کد `AUTH_REQUIRED` و `CART_DISTINCT_LIMIT_EXCEEDED` و `CART_ITEM_STOCK_CLAMPED` و `CART_ITEM_UNAVAILABLE` و `CART_MERGE_ITEM_SKIPPED` و `CART_MERGE_LIMIT_REACHED` در `ERROR_MESSAGES` ثبت می‌شوند.
قوانین پروژه شامل `AGENTS.md` و `.agents/rules/api-services.md` و `.agents/rules/feature-architecture.md` و `.agents/rules/responsive-ui.md` (بریک‌پوینت‌های معنایی، کامنت فقط انگلیسی، گارد تایپ با `@sindresorhus/is` و مرزبندی ایمپورت ESLint) در تمام بخش‌ها اجباری است.
تمام متن‌های فارسی نمایشی دقیقاً از جدول پیام‌های کاربری `frontend-tasks.md` در `constants.ts` متمرکز می‌شوند؛ دکمه «حذف همه» و ردیف ثابت «هزینه ارسال: رایگان» حذف می‌شوند؛ لینک اقلام سبد به `/shop/${item.productId}` می‌رود.

## گام‌های اجرا، بخش‌بندی ساب‌ایجنت‌ها و حالت‌های لبه

ساختار تیمی طوری طراحی شده است که هر بخش مالکیت فایل‌های کاملاً مجزا داشته باشد، با کانتکست تمیز اجرا شود تا ریسک توهم کاهش یابد و پس از اتمام هر موج، بازبین مجزا کد را با پلن تطبیق دهد.

گام صفر (سرپرست تیم): بررسی وضعیت گیت و ساخت برنچ مجزا با نام `agy/cart-fe` پیش از هر تغییر در فایل‌های منبع.

بخش یک — موج اول (تسک `FE-01`: قرارداد، خطا، سرویس و ماک MSW):
مالکیت فایل‌ها شامل `src/core/contracts/cart/*`، `error-messages.ts`، `normalizeError.ts`، `src/core/services/domains/cart/*`، `cart-handlers.ts`، `handlers.ts` و `cart.test.ts` است.
معیار بستن تسک: تایپ‌های `camelCase` منطبق بر محصول، باز کردن پاکت `{ data, meta }`، حفظ کلید `attributes`، پیاده‌سازی پنج عملیات `preview` و `get` و `set` و `delete` و `merge` با `cart-actions.ts`، ماک سناریومحور تمام وضعیت‌ها (موجود، تعدیل موجودی، ناموجود، سقف ۳۰ ترکیب، رد قلم ادغام، سقف ادغام، ترتیب جدید به قدیم، `PUT` تکرارپذیر) و پاس شدن `cart.test.ts`.
ساب‌ایجنت‌ها: یک توسعه‌دهنده مجزا (`P1-Dev`) و پس از پاس شدن تست‌های بخش، یک بازبین مجزا (`P1-Rev`).

بخش دو — موج دوم (تسک `FE-02`: ذخیره‌ساز سبک مهمان و انقضای ۳۰ روزه):
مالکیت فایل‌ها شامل `src/core/states/cart.ts` و `src/core/states/guest-cart.test.ts` است.
معیار بستن تسک: حذف کامل ماک و محاسبات مالی قدیمی، ذخیره فقط `variant_id` و `quantity` در لیست و `updated_at` ریشه زیر کلید `fine-shop-cart`، بازنشانی ایمن ساختارهای قدیمی نامعتبر، ترتیب ثابت جدید به قدیم بدون جابه‌جایی در ویرایش، سقف ۳۰ ترکیب متمایز، انقضای خودکار پس از ۳۰ روز با پرچم `GUEST_EXPIRED`، همگام‌سازی بین تب‌ها با رویداد `storage`، نبود هیچ آینه‌ای برای کاربر لاگین‌شده و پاس شدن `guest-cart.test.ts` (`T-FE-02`).
ساب‌ایجنت‌ها: یک توسعه‌دهنده مجزا (`P2-Dev`) پس از تایید بخش یک و پس از آن یک بازبین مجزا (`P2-Rev`).

بخش سه — موج سوم (تسک‌های `FE-07` و `FE-08`: کنترلر مشترک، ادغام خودکار ورود و بازخوانی فوکوس):
مالکیت فایل‌ها شامل `src/core/features/shop/shared/cart-sync/*` و `src/app/(shop)/layout.tsx` است (بررسی فقط‌خواندنی `auth-actions.ts` برای اطمینان از دست نخوردن `localStorage` در خروج).
معیار بستن تسک: ارائه `useCartController` مشترک مطابق مرزبندی ESLint بدون ایمپورت از اسلایس‌ها، فعال‌سازی `refetchOnWindowFocus: true` فقط در کوئری سبد (`FE-08`)، اجرای خودکار `POST /api/cart/merge/` پس از ورود بدون مودال فقط یک‌بار هنگام وجود قلم مهمان، پاک‌سازی فوری `localStorage` صرفاً پس از تایید موفق سرور، حفظ سبد مهمان هنگام خطای شبکه یا `500` (`T-INT-05`)، اعلان‌های دقیق `CART_MERGE_SUCCESS` و `CART_MERGE_ITEM_SKIPPED` و `CART_MERGE_LIMIT_REACHED`، دست نخوردن سبد در بازگشت ناموفق از درگاه (`T-INT-04`) و پاس شدن `cart-sync-utils.test.ts` (`T-FE-06` و `T-INT-01` و `T-INT-05`).
ساب‌ایجنت‌ها: یک توسعه‌دهنده مجزا (`P3-Dev`) پس از تایید بخش دو و پس از آن یک بازبین مجزا (`P3-Rev`).

بخش چهار — موج چهارم موازی الف (تسک `FE-03`: شمارنده هدر و حذف `+` از کارت محصول):
مالکیت فایل‌ها شامل `UserActions.tsx`، `ProductCard.tsx` و حذف `AddToCartButton.tsx` است.
معیار بستن تسک: نمایش `totalQuantity` در هدر موبایل و تبلت و دسکتاپ بدون تاخیر (برای مهمان جمع محلی تا اجرای `preview` و همگام‌سازی فوری با `summary.totalQuantity` پس از آن، برای لاگین‌شده مقدار مستقیم سرور)، حذف کامل دکمه `+` روی کارت محصول در لیست و نبود هیچ ارجاع شکسته در مخزن.
ساب‌ایجنت‌ها: یک توسعه‌دهنده مجزا (`P4-Dev`) موازی با بخش‌های پنج و شش و پس از آن یک بازبین مجزا (`P4-Rev`).

بخش پنج — موج چهارم موازی ب (تسک‌های `FE-04` و `FE-05` و `FE-06`: صفحه تک‌صفحه‌ای سبد، ویرایش با مکث و وضعیت ناموجودی منطبق بر طرح Stitch گزینه یک):
مرجع بصری تاییدشده: پروژه Stitch با شناسه `11009565426706189242` شامل سه نمای دسکتاپ (`CartOptionA.html`) و تبلت (`CartOptionATablet.html`) و موبایل (`CartOptionAMobile.html`) به همراه اتم‌ها و مولکول‌های `AtomButtons` و `AtomBadges` و `AtomStepper` و `AtomInlineAlerts` و `MoleculeCartItemAvailable` و `MoleculeCartItemStockWarning` و `MoleculeCartItemUnavailable` و `MoleculeOrderSummary`.
نگاشت طراحی به پروژه: استفاده از توکن‌های معنایی `src/app/globals.css` و آیکون‌های `lucide-react` و کامپوننت‌های پایه `src/core/components/ui/` و بریک‌پوینت‌های معنایی پروژه (دسکتاپ `laptop:grid-cols-12` با خلاصه چسبان در ستون چهار، تبلت تک‌ستونه با دکمه‌های دو‌ستونه `tablet:grid-cols-2 laptop:grid-cols-1` و موبایل کارت‌های عمودی با دکمه حذف بالا و جمع پایین).
مالکیت فایل‌ها شامل `src/core/features/shop/cart/*` (شامل ریزکامپوننت‌های `CartQuantityStepper.tsx` و `CartInlineAlert.tsx` و `CartColorSwatch.tsx`) و `src/app/(shop)/cart/page.tsx` است.
معیار بستن تسک: چهار حالت `loading` (اسکلت) و `empty` (متن دقیق و دکمه بازگشت به فروشگاه) و `error` (تلاش مجدد) و `populated` بدون صفحه‌بندی، ترتیب ثابت جدید به قدیم، نمایش دو ترکیب متفاوت یک کالا در دو ردیف مستقل با تمام فیلدهای `image` و `title` و `color` و `attributes` و `quantity` و `basePrice` و `discountedPrice` و `lineTotal`، حذف «حذف همه» و «هزینه ارسال: رایگان»، لینک `/shop/${item.productId}`، ویرایش تعداد با تاخیر ۳۰۰ میلی‌ثانیه‌ای و ارسال فقط یک `PUT` نهایی، حداقل تعداد `1`، بازگشت عدد به مقدار تاییدشده سرور در خطای شبکه یا `500` با Toast خطا، نمایش هشدار تعدیل موجودی زیر ردیف (`CART_ITEM_STOCK_CLAMPED`)، ظاهر کم‌رنگ و برچسب «ناموجود» با قفل `+` و `-` و عبارت «محاسبه نشده در جمع سبد» و فعال بودن فقط حذف برای `CART_ITEM_UNAVAILABLE`، مسدودسازی دکمه پرداخت تا حذف اقلام ناموجود با `CartInlineAlert` و چیدمان ریسپانسیو مطابق طرح دسکتاپ/تبلت/موبایل گزینه یک و پاس شدن `cart-ui-utils.test.ts` (`T-FE-03` تا `T-FE-05` و `T-FE-07` و `T-FE-08` و `T-INT-03`).
ساب‌ایجنت‌ها: یک توسعه‌دهنده مجزا (`P5-Dev`) موازی با بخش‌های چهار و شش و پس از آن یک بازبین مجزا (`P5-Rev`).

بخش شش — موج چهارم موازی پ (تسک `FE-05` بخش صفحه محصول و اعلان‌ها):
مالکیت فایل‌ها شامل `src/core/utils/cart-toast.tsx`، `src/core/features/shop/product-detail/useProductDetail.ts` و `cart-add-utils.test.ts` است.
معیار بستن تسک: استفاده از `useCartController` در صفحه جزئیات محصول، ارسال `currentQuantity + selectedQuantity` وقتی ترکیب از قبل در سبد است (`T-FE-09`)، مدیریت خطای `CART_DISTINCT_LIMIT_EXCEEDED` با متن رسمی، به‌روزرسانی دقیق متن `cart-toast.tsx` و پاس شدن `cart-add-utils.test.ts`.
ساب‌ایجنت‌ها: یک توسعه‌دهنده مجزا (`P6-Dev`) موازی با بخش‌های چهار و پنج و پس از آن یک بازبین مجزا (`P6-Rev`).

چرخه اصلاح سرپرست تیم: پس از پایان بازبینی همه بخش‌های هر موج، اگر حتی یک بازبین عدم تطابق با پلن، معیار بستن تسک، متن کاربری، تست یا استاندارد پروژه گزارش کند، سرپرست تیم فقط همان بخش‌های مشکل‌دار را به توسعه‌دهندگان جدید می‌سپارد، تست‌های آن بخش را دوباره اجرا می‌کند و بازبین جدید می‌گیرد؛ این چرخه تا تطابق صددرصد ادامه می‌یابد.

تطبیق نهایی سرپرست: پس از اتمام موفق همه بخش‌ها، سرپرست کل خروجی تاییدشده را با سه سند اصلی (`frontend-tasks.md` و `test-tasks.md` و `backend-requirements.md`) و همین پلن تطبیق می‌دهد و جدول ردیابی نهایی را ارائه می‌کند.

## برنامه راستی‌آزمایی

اجرای بررسی اختصاصی برش فرانت‌اند با دستور `node .agents/skills/spec-to-code-harness/scripts/check-fe-slice.mjs` روی کل فایل‌های تغییریافته انجام می‌شود.
اجرای کنترل تایپ و بریک‌پوینت و لینت با دستور `pnpm full-check` تا صفر خطا ادامه می‌یابد.
اجرای تمام تست‌های واحد با دستور `pnpm test` پس از هر بخش و همچنین در پایان کل پروژه انجام می‌شود.
راستی‌آزمایی دستی یا مرورگری برای رفتار واقعی کوکی `httpOnly`، ریدایرکت پس از ورود، دو تب هم‌زمان (`storage` و `refetchOnWindowFocus`) و نمایش ریسپانسیو در موبایل، تبلت و دسکتاپ در گزارش نهایی به‌صورت شفاف مشخص می‌شود.
