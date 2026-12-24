# SmartForm

لایه فرم تایپ‌سیف و یکپارچه برای Next.js App Router و React 19 که روی `react-hook-form` و `zod` ساخته شده است تا boilerplate فرم‌ها، دسترسی‌پذیری، نرمال‌سازی ارقام فارسی/عربی، تاریخ جلالی و خطاهای سمت سرور را در یک نقطه خروجی مشترک (`index.ts`) مدیریت کند.

---

## چرا SmartForm؟

- اتصال خودکار `zodResolver` همراه با حفظ نوع دقیق `z.input` و `z.output` (بدون پهن شدن `FieldPath`)
- فعال‌سازی یک‌باره پیام‌های پیش‌فرض فارسی Zod در زمان بارگذاری ماژول (`installPersianFormLocale`)
- تولید خودکار `id`، `aria-invalid` و `aria-describedby` و اتصال صحیح `label`، `description` و `error`
- پشتیبانی از نرمال‌سازی ارقام فارسی/عربی به انگلیسی فقط برای فیلدهای موردنظر (`normalize`)
- جلوگیری از خطای مقدار `undefined` در فیلدهای عددی Zod 4 با `emptyValue` و تایپ `NativeInputValue`
- مدیریت آماده وضعیت ارسال، غیرفعال کردن خودکار `fieldset` و هشدار خروج با تغییرات ذخیره‌نشده
- نگاشت تمیز خطاهای بک‌اند روی `root` و تک‌تک فیلدها با `applyServerErrors`

---

## وابستگی‌ها (Dependencies)

### پکیج‌های خارجی

| پکیج                  | نسخه فعلی پروژه | نقش در `SmartForm`                                          |
| --------------------- | --------------- | ----------------------------------------------------------- |
| `react`               | `19.2.4`        | `createContext`، `useContext`، `useEffect`، `useId`         |
| `react-hook-form`     | `^7.83.0`       | موتور اصلی فرم (`useForm`، `Controller`، `useWatch` و ...)  |
| `@hookform/resolvers` | `^5.9.0`        | پل اتصال Zod به `react-hook-form` از طریق `zodResolver`     |
| `zod`                 | `^4.4.3`        | اعتبارسنجی اسکیما، `z.input`/`z.output` و locale فارسی Zod  |
| `date-fns-jalali`     | `4.4.0-0`       | `parse`، `format` و `isValid` برای تاریخ شمسی               |
| `cn`                  | `^0.2.5`        | ترکیب کلاس‌های Tailwind در کامپوننت‌ها                       |
| `lucide-react`        | `^1.27.0`       | آیکون `Loader2` در حالت بارگذاری `FormSubmit`               |

### ماژول‌های داخلی پروژه

| مسیر                             | موارد استفاده‌شده                                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| `@/core/components/ui/field`     | `Field`، `FieldContent`، `FieldDescription`، `FieldError`، `FieldGroup`، `FieldLabel` |
| `@/core/components/ui/button`    | `Button` (در `FormSubmit`)                                                         |
| `@/core/utils/helpers`           | `digitsArToEn` و `digitsFaToEn` (در `normalizeNumerals`)                           |

---

## ساختار پوشه

| فایل                   | مسئولیت                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- |
| `index.ts`             | نقطه خروجی مشترک تمام کامپوننت‌ها، هوک‌ها، توابع کمکی و تایپ‌ها (شامل `FieldGroup`) |
| `types.ts`             | تایپ‌های خالص و مشترک (`FormSchema`، `FormApi`، `NativeInputValue` و ...)        |
| `utils.ts`             | توابع خالص: جمع‌آوری خطا، نصب locale فارسی، نرمال‌سازی، تاریخ جلالی و خطای سرور   |
| `Form.tsx`             | کامپوننت ریشه `Form`، هوک `useFormApi` و مدیریت `beforeunload`                   |
| `FormFieldContext.tsx` | کانتکست فیلد، هوک `useFormField` و کامپوننت `FormFieldError`                     |
| `FormField.tsx`        | کنترلر یکپارچه فیلد با لیبل، توضیح، خطا و دسترسی‌پذیری                           |
| `FormError.tsx`        | نمایش خطای سطح فرم (`errors.root`) یا پیام دلخواه با `role="alert"`              |
| `FormFieldSet.tsx`     | گروه‌بندی معنایی فیلدها با `fieldset`، `legend` و `description`                   |
| `FormWatch.tsx`        | رصد واکنشی یک فیلد بدون نیاز به رندر مجدد کل فرم                                 |
| `FormSubmit.tsx`       | دکمه ارسال با مدیریت `isSubmitting`، `requireDirty` و نمایش اسپینر               |

---

## شروع سریع

```tsx
import { z } from "zod";

import {
  FieldGroup,
  Form,
  FormError,
  FormField,
  FormSubmit,
} from "@/core/components/custom/SmartForm";
import { Input } from "@/core/components/ui/input";

const profileSchema = z.object({
  fullName: z.string().min(2),
});

export function ProfileForm() {
  return (
    <Form
      schema={profileSchema}
      defaultValues={{ fullName: "" }}
      onSubmit={(values) => {
        console.log(values.fullName);
      }}
    >
      <FieldGroup>
        <FormError />

        <FormField name="fullName" label="نام و نام خانوادگی">
          {({ field }) => <Input {...field} placeholder="مثلاً علی رضایی" />}
        </FormField>

        <FormSubmit>ذخیره</FormSubmit>
      </FieldGroup>
    </Form>
  );
}
```

---

## مرجع کامل قابلیت‌ها

### ۱. `Form` و `useFormApi`

- حالت داخلی: فقط `schema` و `defaultValues` بدهید؛ `Form` خودش `useForm` را با `zodResolver` می‌سازد.
- حالت خارجی: اگر به نمونه فرم بیرون از `Form` نیاز دارید، `form` را از `useForm` بسازید و به `<Form form={form}>` بدهید.
- `children` می‌تواند به‌صورت تابع `(form) => ReactNode` هم ارسال شود.
- `disableWhileSubmitting` (پیش‌فرض `true`): هنگام ارسال، کل `fieldset` داخلی را غیرفعال می‌کند.
- `warnOnUnsavedChanges` (پیش‌فرض `false` یا رشته پیام سفارشی): هنگام وجود تغییر ذخیره‌نشده، هشدار `beforeunload` مرورگر را فعال می‌کند.
- `onInvalid`: در محیط `development` و هنگام وجود `schema`، خطاهای اعتبارسنجی را در کنسول لاگ کرده و کال‌بک شما را صدا می‌زند.
- `useFormApi<typeof schema>()`: دسترسی تایپ‌سیف به نمونه فرم در هر کامپوننت فرزند `<Form>`.

```tsx
import { useFormApi } from "@/core/components/custom/SmartForm";

function ResetButton() {
  const form = useFormApi<typeof profileSchema>();

  return (
    <button type="button" onClick={() => form.reset()}>
      بازنشانی
    </button>
  );
}
```

### ۲. `FormField`، `FormFieldError` و `useFormField`

- `normalize`: پیش‌فرض `false` است تا متن فارسی دست‌نخورده بماند؛ برای فیلدهایی مثل موبایل، کد ملی یا قیمت از `normalizeNumerals` استفاده کنید.
- `emptyValue`: وقتی مقدار فیلد `undefined` است (مثلاً در `z.coerce.number()`)، مقدار جایگزین کنترل‌شده را برمی‌گرداند.
- `orientation`: مقدار `"vertical"` (پیش‌فرض) یا افقی (`Field` از `@/core/components/ui/field`) را پشتیبانی می‌کند.
- `control`: اگر `FormField` بیرون از `Form` استفاده شود می‌توان `control` را مستقیم پاس داد.
- `FormFieldError`: خطای فعلی همان `FormField` را نمایش می‌دهد یا در صورت پاس دادن `children` متن دلخواه چاپ می‌کند.
- `useFormField()`: خواندن `controlId`، `descriptionId`، `errorId`، `describedBy`، `invalid` و آرایه `errors` داخل `FormField`.

```tsx
import {
  FormField,
  normalizeNumerals,
} from "@/core/components/custom/SmartForm";

<FormField
  name="phone"
  label="شماره موبایل"
  description="ارقام فارسی به‌صورت خودکار انگلیسی می‌شوند"
  normalize={normalizeNumerals}
  emptyValue=""
>
  {({ field }) => <Input {...field} inputMode="tel" />}
</FormField>;
```

### ۳. `FormSubmit`

- به‌صورت خودکار در حین `isSubmitting` غیرفعال شده و آیکون چرخان `Loader2` نمایش می‌دهد.
- با `requireDirty` تا زمانی که کاربر تغییری در فرم ایجاد نکرده دکمه غیرفعال می‌ماند.
- با `loading` می‌توانید وضعیت بارگذاری بیرونی (مثل mutation) را هم اعمال کنید.
- با تابع `children={({ isSubmitting, isDirty, isValid }) => ...}` متن یا UI دکمه را پویا کنید.

```tsx
<FormSubmit requireDirty loading={isPending}>
  {({ isSubmitting }) => (isSubmitting ? "در حال ذخیره..." : "ثبت تغییرات")}
</FormSubmit>
```

### ۴. `FormWatch`

- مقدار یک فیلد را بدون رندر دوباره کل فرم می‌خواند و در صورت `undefined` مقدار `defaultValue` را می‌دهد.

```tsx
import { FormWatch } from "@/core/components/custom/SmartForm";

<FormWatch name="hasDiscount" defaultValue={false}>
  {(hasDiscount) =>
    hasDiscount ? (
      <FormField name="discountCode" label="کد تخفیف">
        {({ field }) => <Input {...field} />}
      </FormField>
    ) : null
  }
</FormWatch>;
```

### ۵. `FormFieldSet` و `FieldGroup`

- `FormFieldSet`: برای گروه‌بندی معنایی بخش‌های فرم با `legend` و `description`.
- `FieldGroup`: مستقیماً از `@/core/components/ui/field` بازنشر (re-export) شده تا مصرف‌کننده نیاز به ایمپورت جداگانه نداشته باشد.

### ۶. `FormError` و `applyServerErrors`

- `applyServerErrors(form, { message, fields })` پیام کلی را روی `root` و خطای هر کلید (رشته یا آرایه رشته) را روی فیلد متناظر قرار می‌دهد.
- `FormError` خطای `root` را با `role="alert"` نمایش می‌دهد (و با `children` امکان نمایش پیام سفارشی دارد).

```tsx
import {
  applyServerErrors,
  FormError,
  type FormApi,
} from "@/core/components/custom/SmartForm";

function handleApiFailure(form: FormApi<typeof profileSchema>) {
  applyServerErrors(form, {
    message: "خطا در ثبت اطلاعات",
    fields: {
      fullName: ["این نام مجاز نیست."],
    },
  });
}

// Inside <Form>:
<FormError />;
```

### ۷. توابع تاریخ جلالی و نرمال‌سازی

- `jalaliDate({ pattern?, message? })`: اسکیمای Zod برای دریافت رشته شمسی (حتی با ارقام فارسی/عربی)، تبدیل به `Date` و اعتبارسنجی.
- `parseJalaliDate(value, pattern?)`: تبدیل رشته تاریخ شمسی (پیش‌فرض `"yyyy/MM/dd"`) به `Date | null`.
- `formatJalaliDate(date, pattern?)`: تبدیل `Date` معتبر به رشته شمسی (پیش‌فرض `"yyyy/MM/dd"`).
- `normalizeNumerals(value)`: تبدیل ارقام فارسی و عربی به انگلیسی.
- `installPersianFormLocale()`: به‌صورت خودکار هنگام ایمپورت اجرا می‌شود و فقط یک بار locale فارسی Zod را ثبت می‌کند.

```tsx
import { z } from "zod";

import {
  formatJalaliDate,
  jalaliDate,
  parseJalaliDate,
} from "@/core/components/custom/SmartForm";

const eventSchema = z.object({
  birthDate: jalaliDate({
    pattern: "yyyy/MM/dd",
    message: "تاریخ را به شکل ۱۴۰۴/۰۵/۲۵ وارد کنید",
  }),
});

const parsed = parseJalaliDate("۱۴۰۴/۰۵/۲۵");
const formatted = formatJalaliDate(parsed);
```

---

## نکات مهم مصرف

- همیشه از نقطه خروجی مشترک `@/core/components/custom/SmartForm` ایمپورت کنید نه از فایل‌های داخلی پوشه.
- همه فایل‌های کامپوننت دارای `"use client"` هستند؛ بنابراین در Server Components فقط از آن‌ها داخل کامپوننت‌های کلاینت استفاده کنید.
- تایپ‌های `FormSchema`، `FormApi`، `FormProps`، `FormSharedProps`، `FormFieldProps`، `FormFieldControlProps`، `FieldNormalizer`، `NativeInputValue` و `ServerErrorPayload` از همان `index.ts` قابل ایمپورت هستند.
