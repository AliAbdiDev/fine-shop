export const CART_STORAGE_KEY = "fine-shop-cart";

export const MAX_DISTINCT_CART_ITEMS = 30;

export const GUEST_CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const CART_QUANTITY_DEBOUNCE_MS = 300;

export const CART_UX_COPY = {
  LOADING: "در حال به‌روزرسانی اطلاعات زندهٔ سبد خرید...",
  EMPTY: "سبد خرید شما خالی است.",
  EMPTY_CTA: "بازگشت به فروشگاه",
  CART_ITEM_ADDED: "کالا به سبد خرید اضافه شد.",
  CART_ITEM_ADDED_LINK: "مشاهده سبد خرید",
  CART_DISTINCT_LIMIT_EXCEEDED:
    "حداکثر ۳۰ کالای متفاوت می‌تواند هم‌زمان در سبد خرید باشد.",
  CART_ITEM_STOCK_CLAMPED:
    "موجودی این کالا کاهش یافته و تعداد آن به حداکثر موجودی فعلی تنظیم شد.",
  CART_ITEM_UNAVAILABLE:
    "ناموجود — برای ادامهٔ خرید، این کالا را از سبد حذف کنید.",
  UNAVAILABLE_BADGE: "ناموجود",
  UNAVAILABLE_EXCLUDED: "محاسبه نشده در جمع سبد",
  CART_MERGE_SUCCESS: "سبد خرید قبلی شما با کالاهای جدید ادغام شد.",
  CART_MERGE_ITEM_SKIPPED:
    "برخی از کالاهای سبد موقت ناموجود یا غیرفعال بودند و به سبد حساب شما اضافه نشدند.",
  CART_MERGE_LIMIT_REACHED:
    "به دلیل تکمیل ظرفیت ۳۰ کالا، برخی از اقلام جدید به سبد اضافه نشدند.",
  NETWORK_ERROR:
    "ارتباط برقرار نشد و تعداد کالا به آخرین مقدار تأییدشده بازگردانده شد.",
  CHECKOUT_BLOCKED_UNAVAILABLE:
    "تا زمان حذف کالاهای ناموجود، امکان ادامه به پرداخت وجود ندارد.",
  GUEST_EXPIRED: "مدت نگهداری سبد خرید موقت به پایان رسید و سبد خالی شد.",
} as const;
