# برنامه پیاده‌سازی بهبود رابط کاربری موبایل پنل فروشنده

## شرح هدف

هدف این برنامه، رفع ضعف‌های تاییدشده در تجربه کاربری موبایل پنل فروشنده (`admin`) برای افراد غیرفنی است؛ به‌گونه‌ای که تمامی بخش‌های موبایل در یک دامنه کاملاً مجزا داخل پوشه [mobile](file:///j:/dev/projects/fine-shop/src/core/features/admin/mobile) توسعه و نگهداری شوند و هیچ تغییر منفی روی رابط کاربری دسکتاپ یا بخش فروشگاه ایجاد نشود.

تمامی موارد خط‌خورده توسط کاربر شامل موارد ۳ و ۵، فیلترهای چیپی لیست محصولات و کل بخش سوم (فرم ایجاد و ویرایش محصول و ویژگی‌ها) از این برنامه حذف شده‌اند.

## نکات کلیدی و محدودیت‌های معماری

> [!IMPORTANT]
> تمامی کامپوننت‌های فعلی دسکتاپ شامل [DataTable.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/table/DataTable.tsx)، [Pagination.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/table/Pagination.tsx)، [app-sidebar.tsx](file:///j:/dev/projects/fine-shop/src/core/components/app-sidebar.tsx)، [PanelHeader.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/layout/PanelHeader.tsx)، [AlertModal.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/AlertModal.tsx)، [ProfileFields.tsx](file:///j:/dev/projects/fine-shop/src/core/features/admin/profile/ProfileFields.tsx) و [column.tsx](file:///j:/dev/projects/fine-shop/src/core/features/admin/products/column.tsx) بدون تغییر باقی می‌مانند تا عملکرد دسکتاپ کاملاً حفظ شود.

> [!NOTE]
> برای جلوگیری از مهندسی بیش‌ازحد و ایجاد انتزاع‌های اضافی، هیچ لایه جنریک جدیدی برای کارت یا جدول ساخته نمی‌شود؛ سوئیچ بین نمای موبایل و دسکتاپ مستقیماً در لایه و صفحات با هوک [useIsMobile](file:///j:/dev/projects/fine-shop/src/core/hooks/use-mobile.ts#L7-L20) و نقطه شکست `BREAKPOINTS.md` در [misc.ts](file:///j:/dev/projects/fine-shop/src/core/constants/misc.ts#L10) انجام می‌گیرد.

ساختار دامنه مجزای موبایل به صورت تخت و هم‌مکان در [mobile](file:///j:/dev/projects/fine-shop/src/core/features/admin/mobile) به شکل زیر خواهد بود:

```text
src/core/features/admin/mobile/
├── MobileAdminShell.tsx       # Mobile top bar, natural scroll container, logout confirm
├── MobileBottomNav.tsx        # Fixed 4-item bottom tab bar for mobile
├── MobileConfirmDrawer.tsx    # Bottom-sheet confirmation wrapper over DrawerDialog
├── MobileListSkeleton.tsx     # Card-shaped loading skeletons for 360px+ viewports
├── MobilePagination.tsx       # Simple Prev/Next pager with Persian page & total count
├── MobileSearchInput.tsx      # Full-width 44px search input with quick-clear button
├── MobileProductsView.tsx     # Mobile cards, search, edit/delete actions for products
├── MobileUsersView.tsx        # Mobile cards, search, block/activate actions for users
└── MobileProfileView.tsx      # Mobile-friendly profile form with email & 44px inputs
```

---

## تغییرات پیشنهادی در قالب تسک‌های کوچک

### تسک ۱: پوسته مجزای موبایل، نوار پایین و پنجره تایید کشویی

ایجاد پوسته مخصوص موبایل پنل فروشنده برای جایگزینی اسکرول محبوس دسکتاپ، حذف تداخل کشوی کناری و افزودن نوار ناوبری پایین صفحه در دسترس انگشت شست.

#### فایل [NEW] `src/core/features/admin/mobile/MobileConfirmDrawer.tsx`

ساخت یک پوشش ساده روی [DrawerDialog.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/modal-drawer/DrawerDialog.tsx#L38-L176) جهت نمایش تاییدیه‌های خروج، حذف محصول و مسدودسازی کاربر در قالب کشوی پایینی یک‌دستی در موبایل.

دکمه‌های تایید و انصراف داخل فوتر کشو به صورت تمام‌عرض با ارتفاع `min-h-11` چیده می‌شوند تا خطای لمس به حداقل برسد.

#### فایل [NEW] `src/core/features/admin/mobile/MobileBottomNav.tsx`

ایجاد نوار ناوبری ثابت در پایین صفحه شامل چهار مقصد اصلی با استفاده از ثابت‌های `ROUTES` در [misc.ts](file:///j:/dev/projects/fine-shop/src/core/constants/misc.ts#L45-L51): «محصولات»، «افزودن محصول»، «کاربران» و «پروفایل».

هر تب دارای آیکون واضح، برچسب کوتاه فارسی، وضعیت فعال متمایز بر اساس `usePathname()` و حداقل ارتفاع `min-h-11` خواهد بود.

#### فایل [NEW] `src/core/features/admin/mobile/MobileAdminShell.tsx`

ایجاد پوسته با اسکرول طبیعی صفحه (`min-h-dvh` بدون `100vh` و بدون `ScrollArea`) همراه با فاصله افقی مناسب موبایل (`px-3 py-4`) و فاصله پایین ایمن (`pb-24`) برای جلوگیری از افتادن محتوا زیر نوار پایین.

در هدر چسبان بالایی، عنوان مسیر فعلی، لینک «فروشگاه» (`ROUTES.HOME`) و دکمه خروج با ارتفاع ۴۴ پیکسل قرار می‌گیرد که با لمس خروج، پنجره `MobileConfirmDrawer` باز شده و پس از تایید، تابع `actionLogout()` فراخوانی می‌شود.

#### فایل [MODIFY] [layout.tsx](file:///j:/dev/projects/fine-shop/src/app/admin/layout.tsx#L14-L38)

افزودن بررسی `useIsMobile(BREAKPOINTS.md)` با حفظ افکت به‌روزرسانی `document.title` در ابتدای کامپوننت؛ هنگام `isMobile === true` کامپوننت `MobileAdminShell` رندر می‌شود، هنگام `isMobile === undefined` یک اسکلت ساده هم‌رنگ پس‌زمینه نمایش داده می‌شود و در حالت دسکتاپ (`false`) ساختار قبلی دقیقاً بدون تغییر رندر می‌گردد.

```tsx
const isMobile = useIsMobile(BREAKPOINTS.md);

if (isMobile === undefined) {
  return <div className="bg-background min-h-dvh" />;
}

if (isMobile) {
  return <MobileAdminShell>{children}</MobileAdminShell>;
}
```

معیار پذیرش تسک ۱ به شرح زیر است:

- در عرض زیر ۷۶۸ پیکسل، صفحه با اسکرول طبیعی مرورگر بالا و پایین برود و هیچ اسکرول محبوس یا بریدگی زیر نوار آدرس مرورگر وجود نداشته باشد.
- نوار ناوبری پایین صفحه با چهار تب محصولات، افزودن محصول، کاربران و پروفایل نمایش داده شود و تمام تب‌ها حداقل ارتفاع ۴۴ پیکسل داشته باشند.
- زدن دکمه خروج در هدر موبایل ابتدا کشوی تایید را باز کند و بلافاصله کاربر را خارج نکند.
- در عرض ۷۶۸ پیکسل و بالاتر، ظاهر و رفتار سایدبار، هدر و اسکرول دسکتاپ دقیقاً مطابق قبل بدون هیچ تغییری کار کند.

---

### تسک ۲: جابه‌جایی اعلان‌ها به بالای صفحه فقط در موبایل پنل فروشنده

رفع هم‌پوشانی پیام‌های موفقیت و خطا (`toast`) با نوار ناوبری پایین و دکمه‌های پایین فرم در موبایل پنل بدون تغییر محل اعلان‌ها در دسکتاپ یا فروشگاه.

#### فایل [NEW] `src/core/components/custom/AppToaster.tsx`

ایجاد یک پوشش کلاینتی کوتاه که با استفاده از `usePathname()` و `useIsMobile(BREAKPOINTS.md)` موقعیت `Toaster` را تنها زمانی که `isMobile === true` و مسیر با `ROUTES.ADMIN` شروع می‌شود روی `"top-center"` قرار دهد و در تمام حالت‌های دیگر `"bottom-center"` باقی بماند.

#### فایل [MODIFY] [layout.tsx](file:///j:/dev/projects/fine-shop/src/app/layout.tsx#L83-L89)

جایگزینی مستقیم `<Toaster ... />` با `<AppToaster />` با حفظ ویژگی‌های `richColors`، `closeButton`، `dir="rtl"` و `swipeDirections`.

معیار پذیرش تسک ۲ به شرح زیر است:

- در صفحات `/admin/*` روی موبایل زیر ۷۶۸ پیکسل، اعلان‌های موفقیت و خطا در بالای صفحه (`top-center`) نمایش داده شوند و روی نوار پایین یا دکمه‌های فرم نیفتند.
- در دسکتاپ `/admin/*` و همچنین در کل صفحات فروشگاه (`/` و `/shop`) در هر دو حالت موبایل و دسکتاپ، اعلان‌ها همچنان در `bottom-center` نمایش داده شوند.

---

### تسک ۳: اجزای مشترک ساده لیست‌های موبایل (جستجو، صفحه‌بندی و اسکلت)

ساخت سه کامپوننت کوچک و سبک داخل [mobile](file:///j:/dev/projects/fine-shop/src/core/features/admin/mobile) برای استفاده مشترک در لیست محصولات و کاربران موبایل، بدون دستکاری `DataTable` و `Pagination` دسکتاپ.

#### فایل [NEW] `src/core/features/admin/mobile/MobileSearchInput.tsx`

ساخت کادر جستجوی تمام‌عرض (`w-full`) با ارتفاع `min-h-11`، آیکون ذره‌بین و دکمه پاک‌کردن سریع (`X`) با مساحت لمسی ۴۴ در ۴۴ پیکسل زمانی که مقدار جستجو خالی نیست.

#### فایل [NEW] `src/core/features/admin/mobile/MobilePagination.tsx`

ساخت صفحه‌بندی ساده موبایلی بدون انتخابگر تعداد در صفحه، شامل دو دکمه بزرگ `min-h-11` برای «صفحه قبلی» و «صفحه بعدی» با آیکون‌های هم‌جهت راست‌به‌چپ، متن فارسی «صفحه X از Y» با `toPersianNum` و نمایش تعداد کل موارد از `rowCount`.

#### فایل [NEW] `src/core/features/admin/mobile/MobileListSkeleton.tsx`

ساخت اسکلت بارگذاری کارتی در موبایل با عرض انعطاف‌پذیر (`w-full`) تا در صفحه ۳۶۰ پیکسلی هیچ بیرون‌زدگی افقی رخ ندهد.

#### فایل [MODIFY] [loading.tsx](file:///j:/dev/projects/fine-shop/src/app/admin/loading.tsx)

افزودن یک سوئیچ کلاینتی ساده در فایل یا کامپوننت بارگذاری تا در حالت موبایل `MobileListSkeleton` و در دسکتاپ همان `PageSkeleton` قبلی نمایش داده شود.

معیار پذیرش تسک ۳ به شرح زیر است:

- کادر جستجو تمام عرض ظرف موبایل را بگیرد، حداقل ارتفاع ۴۴ پیکسل داشته باشد و دکمه ضربدر آن متن را با یک لمس پاک کند.
- صفحه‌بندی در عرض ۳۶۰ پیکسل هیچ اسکرول افقی یا بیرون‌زدگی نداشته باشد، تمامی اعداد با فونت فارسی نمایش داده شوند و دکمه‌های قبلی و بعدی حداقل ۴۴ پیکسل ارتفاع داشته باشند.
- اسکلت بارگذاری در عرض ۳۶۰ پیکسل بدون هیچ بیرون‌زدگی رندر شود و کامپوننت‌های [Pagination.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/table/Pagination.tsx) و [Page.tsx](file:///j:/dev/projects/fine-shop/src/core/components/custom/layout/Page.tsx) در دسکتاپ دست‌نخورده بمانند.

---

### تسک ۴: نمای کارتی موبایل برای لیست محصولات

جایگزینی جدول هفت‌ستونه محصولات در موبایل با کارت‌های عمودی خوانا، دکمه‌های مستقیم ویرایش و حذف بدون منوی کشویی مزاحم، جستجوی متنی ساده و پیام خالی راهنما.

#### فایل [NEW] `src/core/features/admin/mobile/MobileProductsView.tsx`

پیاده‌سازی صفحه محصولات موبایل با جزئیات زیر:

- هدر شامل عنوان «مدیریت محصولات» و دکمه تمام‌عرض `min-h-11` «ایجاد محصول» با هدایت به `ROUTES.PRODUCTS_CREATE_UPDATE`.
- استفاده از `MobileSearchInput` همراه با `useDebounce` و اتصال به `useProducts({ page, pageSize: size, search: search || undefined })` و `usePaginationQuery({ resetDeps: [search] })` بدون هیچ فیلتر چیپی.
- نمایش هر محصول در یک کارت عمودی شامل نام محصول، برچسب دسته‌بندی، برچسب وضعیت موجودی («موجود» / «ناموجود»)، تعداد موجودی با `toPersianNum` و قیمت پایه و تخفیف‌خورده همراه با درصد تخفیف و واحد «تومان».
- قرارگیری دو دکمه واضح «ویرایش» و «حذف» با حداقل ارتفاع `min-h-11` در پایین هر کارت بدون استفاده از منوی سه‌نقطه `Dropdown`.
- باز شدن `MobileConfirmDrawer` هنگام لمس حذف و اجرای `remove.mutate(product.id)` پس از تایید کاربر.
- نمایش `MobileListSkeleton` در زمان بارگذاری، نمایش راهنما همراه با دکمه «ایجاد اولین محصول» یا «پاک کردن جستجو» در حالت خالی بودن لیست، و نمایش `MobilePagination` در پایین لیست.

#### فایل [MODIFY] [page.tsx](file:///j:/dev/projects/fine-shop/src/app/admin/products/page.tsx#L24-L67)

تفکیک بخش فعلی صفحه به تابع محلی `DesktopProductsView` در همین فایل و سوئیچ با `useIsMobile(BREAKPOINTS.md)` به `MobileProductsView` در موبایل؛ این کار جلوی فراخوانی هم‌زمان کوئری‌های موبایل و دسکتاپ را می‌گیرد.

معیار پذیرش تسک ۴ به شرح زیر است:

- در موبایل هیچ جدولی با اسکرول افقی وجود نداشته باشد و تمام اطلاعات محصول همراه با واحد «تومان» و دکمه‌های «ویرایش» و «حذف» مستقیماً روی کارت دیده شوند.
- جستجوی متنی با دیبانس لیست محصولات را به‌روزرسانی کند و صفحه به ۱ برگردد؛ هیچ چیپ فیلتری در صفحه وجود نداشته باشد.
- لمس دکمه «حذف» کشوی تایید پایینی را باز کند و پس از تایید، محصول حذف شود.
- در حالت بدون محصول، دکمه «ایجاد اولین محصول» و در حالت جستجوی بی‌نتیجه، دکمه «پاک کردن جستجو» نمایش داده شود.
- نمای جدول دسکتاپ در عرض ۷۶۸ پیکسل و بالاتر دقیقاً مثل قبل باقی بماند.

---

### تسک ۵: نمای کارتی موبایل برای مدیریت کاربران

جایگزینی جدول نه‌ستونه کاربران در موبایل با کارت‌های قابل اسکن، جستجوی تمام‌عرض و دکمه واضح تغییر وضعیت دسترسی همراه با کشوی تایید.

#### فایل [NEW] `src/core/features/admin/mobile/MobileUsersView.tsx`

پیاده‌سازی صفحه کاربران موبایل با جزئیات زیر:

- هدر صفحه به همراه `MobileSearchInput` تمام‌عرض متصل به `useDebounce`، `usePaginationQuery` و `useUsers`.
- نمایش هر کاربر در یک کارت عمودی شامل تصویر پروفایل یا آیکون پیش‌فرض، نام و نام خانوادگی، برچسب‌های وضعیت («فعال» / «غیرفعال») و نقش («مدیر» / «مشتری»)، ایمیل، شماره تماس با `formatPhone` و `toPersianNum`، و تاریخ ثبت‌نام و آخرین ورود با `formatAnyDate`.
- قرارگیری دکمه تمام‌عرض «مسدود کردن» یا «فعال کردن» با حداقل ارتفاع `min-h-11` در پایین کارت (غیرفعال برای کاربران `isSuperuser`) که با لمس آن `MobileConfirmDrawer` باز می‌شود و پس از تایید، `activate.mutate` را اجرا می‌کند.
- نمایش `MobileListSkeleton` هنگام بارگذاری، حالت خالی همراه با دکمه «پاک کردن جستجو» و `MobilePagination` در پایین صفحه.

#### فایل [MODIFY] [page.tsx](file:///j:/dev/projects/fine-shop/src/app/admin/users/page.tsx#L205-L260)

تفکیک نمای دسکتاپ فعلی به `DesktopUsersView` در همین فایل و رندر `MobileUsersView` هنگام `isMobile === true`.

معیار پذیرش تسک ۵ به شرح زیر است:

- در موبایل تمام اطلاعات کاربر و دکمه «مسدود کردن» یا «فعال کردن» بدون هیچ اسکرول افقی داخل کارت قابل مشاهده و لمس با ارتفاع حداقل ۴۴ پیکسل باشند.
- جستجوی ایمیل یا نام با کادر تمام‌عرض و دکمه پاک‌کردن سریع کار کند.
- تاییدیه مسدود کردن یا فعال کردن در کشوی پایینی باز شود و وضعیت غیرفعال بودن دکمه برای مدیر کل حفظ گردد.
- جدول دسکتاپ کاربران در [users/page.tsx](file:///j:/dev/projects/fine-shop/src/app/admin/users/page.tsx) هیچ تغییری نکند.

---

### تسک ۶: صفحه پروفایل فروشنده در موبایل

بهبود خوانایی و تراز فرم پروفایل فروشنده در موبایل با نمایش واضح ایمیل، اصلاح تراز شماره تماس، رفع محدودیت عرض باکس خطای تصویر و دکمه ذخیره تمام‌عرض.

#### فایل [NEW] `src/core/features/admin/mobile/MobileProfileView.tsx`

پیاده‌سازی نمای موبایل پروفایل با جزئیات زیر:

- استفاده از کامپوننت `Form` با `schema={userSchema}` و فعال‌سازی `warnOnUnsavedChanges` و حفظ منطق موجود فراخوانی `updateProfile` و `removeAvatar`.
- نمایش ایمیل حساب کاربری به عنوان یک فیلد فقط‌خواندنی مشخص در ابتدای فرم به‌جای پنهان شدن داخل متن توضیح هدر.
- فیلدهای نام، نام خانوادگی و شماره تماس با ارتفاع `min-h-11`؛ روی ورودی شماره تماس علاوه بر `type="tel"` کلاس `text-right` اعمال می‌شود تا متن و مقدار جایگزین هم‌تراز با سایر فیلدهای راست‌به‌چپ باقی بمانند.
- حذف محدودیت `max-w-32` از روی `FormField` تصویر پروفایل و قرار دادن برچسب راهنمای «تغییر تصویر پروفایل» در کنار کادر ۱۲۸ پیکسلی `ImageUpload` تا پیام‌های خطا بدون شکستگی فشرده در کل عرض نمایش داده شوند.
- قرارگیری دکمه «ذخیره تغییرات» به صورت تمام‌عرض با ارتفاع `min-h-11` در پایین فرم.

#### فایل [MODIFY] [page.tsx](file:///j:/dev/projects/fine-shop/src/app/admin/profile/page.tsx#L20-L69)

تفکیک نمای فعلی به `DesktopProfileView` در همین فایل و رندر `MobileProfileView` هنگام `isMobile === true`.

معیار پذیرش تسک ۶ به شرح زیر است:

- ایمیل فروشنده به صورت یک فیلد مشخص و فقط‌خواندنی داخل فرم پروفایل موبایل دیده شود.
- ورودی شماره تماس در موبایل از سمت راست هم‌تراز با فیلدهای نام و نام خانوادگی نمایش داده شود و تمامی ورودی‌ها و دکمه ذخیره حداقل ۴۴ پیکسل ارتفاع داشته باشند.
- پیام خطای آپلود تصویر پروفایل در عرض کامل فرم بدون فشردگی در ستون باریک نمایش داده شود.
- فرم دسکتاپ پروفایل و فایل [ProfileFields.tsx](file:///j:/dev/projects/fine-shop/src/core/features/admin/profile/ProfileFields.tsx) کاملاً دست‌نخورده باقی بمانند.

---

## برنامه راستی‌آزمایی و بررسی نهایی

### بررسی خودکار

پس از پایان اجرای تسک‌ها، دستورات زیر برای اطمینان از نبود خطای تایپ‌اسکریپت و لینتینگ اجرا می‌شوند:

```bash
pnpm full-check
```

### بررسی دستی در مرورگر

بررسی چشمی و تعاملی پس از پیاده‌سازی در دو عرض مختلف انجام خواهد شد:

- نمای موبایل در عرض ۳۶۰ پیکسل و ۴۱۲ پیکسل برای بررسی نبود اسکرول افقی، کارکرد نوار پایین، کشوهای تایید، جستجو، صفحه‌بندی ساده، جایگاه اعلان‌ها در بالا و فرم پروفایل.
- نمای دسکتاپ در عرض ۱۲۸۰ پیکسل برای اطمینان قطعی از دست‌نخورده ماندن سایدبار، هدر شناور، جدول محصولات، جدول کاربران، فرم پروفایل و اعلان‌های پایین صفحه در بخش فروشگاه و پنل.
