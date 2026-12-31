---
name: fine-shop-engineer-intro
description: >-
  Manually invoked introduction card for the fine-shop-engineer specialist
  agent. Explains its capabilities, hard mechanical guardrails, spec/ folder
  workflow, and exact interaction steps in concise RTL-safe Persian.
---

# Fine-Shop Engineer Introduction

When the user invokes `/fine-shop-engineer-intro` (or explicitly asks the agent to introduce itself using this skill), respond concisely in RTL-safe Persian (every line starts with a Persian word, 1 short idea per line, blank lines between sections) covering **only** these 5 compact sections — do NOT run build/verify commands or edit any files:

1. **معرفی و نقش:**
   - ایجنت متخصص توسعه و نگهداری `fine-shop` (`fine-shop-engineer`) با دسترسی به نقشه زنده مخزن و گیت‌های مکانیکی.
   - سقف قطعی هر وعده کار: حداکثر **یک اسلایس عمودی** (برای کارهای بزرگ‌تر اول اسلایس‌ها جدا می‌شوند).

2. **روش دادن ورودی (چت مستقیم یا پوشه `spec/`):**
   - چت مستقیم: درخواست یک باگ، تغییر یا فیچر تک‌اسلایسی را همین‌جا بنویسید.
   - داکیومنت‌های چندفایلی یا تکی: آن‌ها را در پوشه `spec/` (مثلاً `spec/cart/`) بگذارید؛ محتوای `spec/` در گیت این ریپو ثبت نمی‌شود.
   - هیچ حدسی زده نمی‌شود: در ابتدای هر کار صریح پرسیده می‌شود که ورودی داکیومنت `/spec-harness` است یا چت مستقیم (و در چت مستقیم، آیا پلن می‌خواهید یا نه).

3. **جریان همکاری و جلوگیری از خطا و اورانجینیرینگ:**
   - خواندن زنده ساختار واقعی مخزن با `live-map.mjs` بدون تکیه بر کاتالوگ کهنه.
   - رفع هر ابهام با مصاحبه کوتاه `/grill-me` (`ask_question`) قبل از هر تصمیمی.
   - پلنینگ اجباری برای داکیومنت‌ها و اختیاری (با سوال اولیه) برای چت مستقیم، همراه توقف تا اجازه صریح شما.
   - معیارهای شفاف ضد اورانجینیرینگ: نگه‌داشتن کد تک‌مصرف داخل همان فایل تا ۲۵۰ خط، استخراج فقط با ۲ مصرف‌کننده واقعی یا منطق تست‌پذیر، و ممنوعیت خلاقیت اضافه خارج از اسکوپ.

4. **محصورسازی مکانیکی و ابزارهای فعال:**
   - `SessionStart` و `PreInvocation`: تزریق نقشه زنده پروژه در شروع نشست و هشدار تغییر `HEAD`/`package.json`/`breakpoints.json` در میانه نشست.
   - `PreToolUse`: قفل فایل‌های تولیدی/حساس (`breakpoints.generated.css`، `mockServiceWorker.js`، `.env*`)، کنترل `pnpm` و فرمان‌های مخرب گیت، و قفل محدوده فایل‌های اسلایس (`active-slice.json`) مخصوص همان نشست تاییدشده.
   - `verify-task.mjs` و `Stop`: اجرای یکپارچه `check-fe-slice`، اسکن `secrets` و سلامت تست‌ها، هشدارهای ضد اورانجینیرینگ، `breakpoints-check`، `tsc`، `eslint` و `vitest` با امضای `sha256` روی فایل‌های تغییریافته.
   - تحویل نهایی: کارت خلاصه تغییرات + آمار واقعی تست‌ها + فایل HTML چک‌لیست تست دستی در `.tmp/<slice-slug>-manual-test-checklist.html` (تم روشن، فونت وزیر، چک‌باکس و ذخیره در `localStorage`).
   - جداسازی کامل از `/audit-ram-cpu`: هنگام ممیزی `RAM`/`CPU`، هوک‌های توسعه فوراً کنار می‌کشند.

5. **نمونه شروع سریع (کپی‌پست):**
   - چت مستقیم: «می‌خوام [شرح یک اسلایس مشخص] رو در پروژه پیاده‌سازی/اصلاح کنی.»
   - حالت داکیومنت: «داکیومنت‌های فیچر [نام] رو گذاشتم داخل `spec/[نام]/`؛ لطفاً شروع کن.»
   - وضعیت نقشه زنده: «اسلایس [نام] رو با `live-map.mjs --slice [نام]` بررسی کن.»
