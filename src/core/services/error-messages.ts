export const INTERNAL_ERROR_CODES = ["NETWORK_ERROR", "UNKNOWN_ERROR"] as const;
export const GENERIC_ERROR =
  "خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید.";
export const GENERIC_SUCCESS = "عملیات با موفقیت انجام شد.";

export const ERROR_MESSAGES = {
  INVALID_REQUEST: "درخواست نامعتبر است.",
  VALIDATION_ERROR: "داده‌ واردشده نامعتبر است.",
  AUTH_REQUIRED: "برای ادامه باید وارد شوید.",
  TOKEN_MISSING: "برای ادامه باید وارد شوید.",
  TOKEN_EXPIRED: "نشست شما منقضی شده است. دوباره وارد شوید.",
  TOKEN_INVALID: "نشست شما نامعتبر است. دوباره وارد شوید.",
  PERMISSION_DENIED: "شما به این بخش دسترسی ندارید.",
  NOT_FOUND: "موردی یافت نشد.",
  EMAIL_ALREADY_EXISTS: "این ایمیل قبلاً ثبت شده است.",
  NUMBER_ALREADY_EXIST: "این شماره قبلاً ثبت شده است.",
  CART_DISTINCT_LIMIT_EXCEEDED:
    "حداکثر ۳۰ کالای متفاوت می‌تواند هم‌زمان در سبد خرید باشد.",
  CART_ITEM_STOCK_CLAMPED:
    "موجودی این کالا کاهش یافته و تعداد آن به حداکثر موجودی فعلی تنظیم شد.",
  CART_ITEM_UNAVAILABLE:
    "ناموجود — برای ادامهٔ خرید، این کالا را از سبد حذف کنید.",
  CART_MERGE_ITEM_SKIPPED:
    "برخی از کالاهای سبد موقت ناموجود یا غیرفعال بودند و به سبد حساب شما اضافه نشدند.",
  CART_MERGE_LIMIT_REACHED:
    "به دلیل تکمیل ظرفیت ۳۰ کالا، برخی از اقلام جدید به سبد اضافه نشدند.",
  RATE_LIMIT_EXCEEDED: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.",
  SERVER_ERROR: "خطای سرور. لطفاً بعداً تلاش کنید.",
  NETWORK_ERROR: "خطا در برقراری ارتباط. اینترنت خود را بررسی کنید.",
  UNKNOWN_ERROR: GENERIC_ERROR,
} as const;

export type InternalErrorCode = (typeof INTERNAL_ERROR_CODES)[number];
export type ErrorMessagesKeys = keyof typeof ERROR_MESSAGES;
export type BackendErrorCode = Exclude<ErrorMessagesKeys, InternalErrorCode>;
export type AppErrorCode = BackendErrorCode | InternalErrorCode;
