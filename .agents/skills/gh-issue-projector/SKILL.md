---
name: gh-issue-projector
description: >-
  Projects already-finalized vertical-slice feature documentation (domains, ADRs,
  backend-requirements, backend-tasks, frontend-tasks, test-tasks) into a
  temporary, copy-paste-ready GitHub Project Issue draft (.tmp/gh-issue-<slug>.md)
  structured as 1 Parent Issue + 3 Sub-Issues (Backend, Frontend, Tests & QA),
  each wrapped in RTL-safe GFM blocks. Use when asked to draft a GitHub issue
  from finalized feature specs or run /draft-gh-issue. Do NOT use for
  writing/editing specs or implementing code.
---

# GH Issue Projector — Ephemeral GFM Draft Generator

## 1. Purpose & Scope

- Act purely as an ephemeral projection layer from already-finalized feature documentation to copy-paste-ready GitHub Flavored Markdown (GFM).
- Never invent new requirements, never alter existing docs, and never duplicate technical specifications.
- Never modify any other skill, workflow, or repository source file.

## 2. Inputs & Mandatory User Story / AC Gate

- `feature_slug` (required): kebab-case slug corresponding to `features/<feature_slug>/` (for example, `cart`).
- `repo_blob_base_url` (optional): base GitHub blob URL for links.
  - Detect dynamically from `git remote get-url origin` and the current default branch when running inside the docs repository.
  - If unavailable or if `origin` points to a code repository rather than the docs repository, ask the user for `repo_blob_base_url` (or omit blob links cleanly instead of guessing a hardcoded URL).
- **User Story & Acceptance Criteria (REQUIRED from the user — HARD GATE):**
  - Never write, invent, guess, paraphrase, or substitute a domain/technical sentence for `## 🎯 یوزر استوری` or `## ✅ معیارهای پذیرش (Acceptance Criteria)`.
  - Only populate the User Story and Acceptance Criteria using the exact product-focused text explicitly provided by the user.
  - If the user has not provided both the User Story and Acceptance Criteria yet, **STOP before writing `.tmp/gh-issue-<feature_slug>.md`** and ask the user to supply them first.

## 3. Source Discovery & Verified Links Only

1. Locate the docs root containing `features/<feature_slug>/` (in the current workspace or explicitly provided path).
2. Scan `features/<feature_slug>/` for:
   - `backend-requirements.md`
   - `backend-tasks.md`
   - `frontend-tasks.md`
   - `test-tasks.md`
3. Scan `domains/` and `adr/` (or `docs/domain/` and `docs/adr/` if that layout is used) to locate the matching domain file and only the ADRs explicitly referenced by the feature docs.
4. **Strict Link Rule:**
   - Generate a GitHub blob link (`[Label](<repo_blob_base_url>/<relative-path>)`) **only** when the target file actually exists on disk.
   - Use POSIX forward slashes (`/`) in URL paths.
   - Never output broken links, guessed filenames, or empty placeholders. Cleanly omit any missing reference.

## 4. Strict Separation Rule (Negative Constraint)

- **Section 1 (Parent Issue Description) MUST ONLY contain these 4 subsections:**
  1. `## 🎯 یوزر استوری` (1 sentence blockquote provided by the user)
  2. `## ✅ معیارهای پذیرش (Acceptance Criteria)` (checkboxes provided by the user only)
  3. `## 📚 مستندات مرجع (Source of Truth)` (verified GitHub links only)
  4. `## 🏁 شرایط بسته شدن (DoD)` (the 3 team DoD checkboxes)
- **FORBIDDEN in Parent Issue Description:**
  - NEVER include individual backend tasks (`BE-*`), frontend tasks (`FE-*`), or test cases (`T-BE-*`, `T-FE-*`, `T-INT-*`).
  - NEVER include `Given / When / Then` blocks.
  - NEVER include API schemas, JSON payloads, error tables, or implementation notes.

## 5. Output Target & RTL Formatting Rules

- Write the temporary draft exclusively to `.tmp/gh-issue-<feature_slug>.md` (ensure `.tmp/` is listed in `.gitignore` so drafts are never staged or committed).
- Structure the file into **4 clearly delimited, copy-paste-ready sections** (1 Parent Issue + 3 Sub-Issues):
  1. `<!-- START: PARENT ISSUE -->` ... `<!-- END: PARENT ISSUE -->`
  2. `<!-- START: SUB-ISSUE 1 - BACKEND -->` ... `<!-- END: SUB-ISSUE 1 - BACKEND -->`
  3. `<!-- START: SUB-ISSUE 2 - FRONTEND -->` ... `<!-- END: SUB-ISSUE 2 - FRONTEND -->`
  4. `<!-- START: SUB-ISSUE 3 - TESTS -->` ... `<!-- END: SUB-ISSUE 3 - TESTS -->`
- Separate consecutive sections with a horizontal rule (`---`) outside the `<div>` tags so nothing bleeds from one section into another.
- Put a plain title suggestion line right inside each section marker (outside `<div dir="rtl">`), so it is easy to copy into GitHub's Issue Title box without mixing it into the body.
- Wrap the entire body of **each** of the 4 sections inside `<div dir="rtl">` and `</div>` with a **mandatory blank line** immediately after `<div dir="rtl">` and immediately before `</div>` so GitHub renders Persian RTL text cleanly while still parsing GFM headings, blockquotes, links, and checkboxes.

## 6. Exact Output Structure (1 Parent + 3 Sub-Issues)

### Section 1 — Parent Issue Description

```markdown
<!-- START: PARENT ISSUE -->
**Suggested Title:** `<نام فارسی فیچر> (<Feature Name>)`

<div dir="rtl">

## 🎯 یوزر استوری

> <یک جمله فارسی پروداکتی دقیقاً ارائه‌شده توسط کاربر>

## ✅ معیارهای پذیرش (Acceptance Criteria)

- [ ] **۱.** <معیار پذیرش اول دقیقاً ارائه‌شده توسط کاربر>

- [ ] **۲.** <معیار پذیرش دوم دقیقاً ارائه‌شده توسط کاربر>

## 📚 مستندات مرجع (Source of Truth)

- **قرارداد بک‌اند:** [Backend Requirements](<verified-url-to-backend-requirements.md>)
- **قوانین دامنه:** [Domain Rules](<verified-url-to-domain-file>)
- **تصمیم‌های معماری (ADR):** [ADR-NNN](<verified-url-to-adr-file>)
- **فایل‌های تسک:** [BE Tasks](<verified-url-to-backend-tasks.md>) | [FE Tasks](<verified-url-to-frontend-tasks.md>) | [Test Tasks](<verified-url-to-test-tasks.md>)

## 🏁 شرایط بسته شدن (DoD)

- [ ] پوش شدن کد بک‌اند روی برنچ اصلی و پاس شدن تست‌های `T-BE` (در لوکال)
- [ ] پوش شدن کد فرانت‌اند روی برنچ اصلی و پاس شدن تست‌های `T-FE`
- [ ] اجرای عملی سناریوهای یکپارچگی (`T-INT`) با اتصال واقعی فرانت به بک‌اند

</div>
<!-- END: PARENT ISSUE -->
```

Section 1 rules:
- Include ONLY the 4 subsections above. Zero `BE-*`, `FE-*`, `T-BE-*`, `T-FE-*`, `T-INT-*` items, zero `Given / When / Then` blocks, and zero schemas.
- Preserve exact Persian numbering and wording of the user-provided Acceptance Criteria.
- Include only verified links in `## 📚 مستندات مرجع (Source of Truth)`. If no ADR exists or is referenced, omit the ADR line cleanly. For the inline task links line, include only the task files that actually exist.
- Keep the three `DoD` checkboxes tailored for two independent repos without PR/CI workflows exactly as shown.

---

### Section 2 — Sub-Issue 1: Backend

```markdown
<!-- START: SUB-ISSUE 1 - BACKEND -->
**Suggested Title:** `[BE] <نام فارسی فیچر>`

<div dir="rtl">

## 📚 مستندات مرجع

- **قرارداد بک‌اند:** [Backend Requirements](<verified-url-to-backend-requirements.md>)
- **فایل تسک‌ها:** [BE Tasks](<verified-url-to-backend-tasks.md>)

## ✅ تسک‌های بک‌اند

- [ ] **تسک `BE-01`:** <title>
  - <معیار تحقق / خلاصه دقیق از backend-tasks.md>

</div>
<!-- END: SUB-ISSUE 1 - BACKEND -->
```

Section 2 rules:
- Extract every backend task faithfully from `backend-tasks.md` into an interactive GFM checkbox (`- [ ]`).
- Preserve exact task IDs (`BE-01`, `BE-02`, ...); never invent, merge, or drop tasks.
- Only include verified reference links (`backend-requirements.md`, `backend-tasks.md`).

---

### Section 3 — Sub-Issue 2: Frontend

```markdown
<!-- START: SUB-ISSUE 2 - FRONTEND -->
**Suggested Title:** `[FE] <نام فارسی فیچر>`

<div dir="rtl">

## 📚 مستندات مرجع

- **فایل تسک‌ها:** [FE Tasks](<verified-url-to-frontend-tasks.md>)
- **قرارداد بک‌اند:** [Backend Requirements](<verified-url-to-backend-requirements.md>)

## ✅ تسک‌های فرانت‌اند

- [ ] **تسک `FE-01`:** <title>
  - <معیار تحقق / خلاصه دقیق از frontend-tasks.md>

</div>
<!-- END: SUB-ISSUE 2 - FRONTEND -->
```

Section 3 rules:
- Extract every frontend task faithfully from `frontend-tasks.md` into an interactive GFM checkbox (`- [ ]`).
- Preserve exact task IDs (`FE-01`, `FE-02`, ...); never invent, merge, or drop tasks.
- Only include verified reference links (`frontend-tasks.md`, `backend-requirements.md`).

---

### Section 4 — Sub-Issue 3: Tests & QA

```markdown
<!-- START: SUB-ISSUE 3 - TESTS -->
**Suggested Title:** `[Tests] <نام فارسی فیچر>`

<div dir="rtl">

## 📚 مستندات مرجع

- **فایل تسک‌های تست:** [Test Tasks](<verified-url-to-test-tasks.md>)

## 🧪 چک‌لیست تست‌های <نام فارسی فیچر> (MVP)

### ۱. تست‌های بک‌اند (Backend Tests)

- [ ] **تست `T-BE-01`:** <title> _(مرجع: <ref>)_
  - **پیش‌شرط (Given):** <پیش‌شرط>
  - **اقدام (When):** <اقدام>
  - **خروجی مورد انتظار (Then):** <نتیجه مورد انتظار>

### ۲. تست‌های فرانت‌اند (Frontend Tests)

- [ ] **تست `T-FE-01`:** <title> _(مرجع: <ref>)_
  - **پیش‌شرط (Given):** <پیش‌شرط>
  - **اقدام (When):** <اقدام>
  - **خروجی مورد انتظار (Then):** <نتیجه مورد انتظار>

### ۳. سناریوهای یکپارچگی و حالت‌های لبه (Integration & Edge Cases)

- [ ] **تست `T-INT-01`:** <title> _(مرجع: <ref>)_
  - **پیش‌شرط (Given):** <پیش‌شرط>
  - **اقدام (When):** <اقدام>
  - **خروجی مورد انتظار (Then):** <نتیجه مورد انتظار>

</div>
<!-- END: SUB-ISSUE 3 - TESTS -->
```

Section 4 rules:
- Convert every test item from `test-tasks.md` faithfully into an interactive GFM checkbox (`- [ ]`).
- Preserve exact test IDs (`T-BE-*`, `T-FE-*`, `T-INT-*`, or any other ID scheme present in `test-tasks.md`) and references using:
  - `- [ ] **تست `T-XX-01`:** <title> _(مرجع: <ref>)_`
  - Indented bullets starting with Persian labels: `**پیش‌شرط (Given):**`, `**اقدام (When):**`, and `**خروجی مورد انتظار (Then):**`.
- Place each test under its corresponding subsection matching `test-tasks.md`; never drop, merge, or invent test items.
- Leave a blank line after `<div dir="rtl">` and before `</div>`.

## 7. Formatting & Quality Guardrails (Persian GFM)

- **Mandatory RTL Wrapper:** Every one of the 4 copy-paste sections MUST start with `<div dir="rtl">` followed by an empty line, and end with an empty line followed by `</div>`.
- **RTL-First Line Starts (Strict):** Wherever Persian text is dominant, every checklist item and bullet inside `<div dir="rtl">` MUST start with a Persian word so GFM renders the line RTL cleanly instead of flipping to LTR:
  - Backend/Frontend tasks: `- [ ] **تسک `BE-01`:** <title>` / `- [ ] **تسک `FE-01`:** <title>` (never start with bare `` `BE-01` `` or `` `FE-01` ``).
  - Test items: `- [ ] **تست `T-XX-01`:** <title> _(مرجع: <ref>)_` (never start with bare `` `T-XX-01` ``).
  - Test sub-bullets: `**پیش‌شرط (Given):**`, `**اقدام (When):**`, and `**خروجی مورد انتظار (Then):**` (never bare `**Given:**` / `**When:**` / `**Then:**`).
- **Zero Duplication:** Never copy API request/response schemas, error tables, or domain rules into the Parent Issue Description.
- **No Nested Bolding:** Never write `**text **bold** text**` (this breaks GitHub Markdown rendering).
- **Valid Link Syntax:** Always `[Display Text](https://...)`, never swapped.
- **Clean Inline Code:** Keep English technical tokens, HTTP methods, endpoints, and test/task IDs inside backticks cleanly mixed with Persian prose.

## 8. Ephemeral Lifecycle & Self-Verification Rule

- Confirm `.tmp/gh-issue-<feature_slug>.md` was written successfully.
- Verify the User Story and Acceptance Criteria in Section 1 match the exact text provided by the user (never synthesized from technical docs).
- **Strict Separation Check:** Verify that Section 1 (`<!-- START: PARENT ISSUE -->` to `<!-- END: PARENT ISSUE -->`) contains **zero** `T-BE-*`, `T-FE-*`, `T-INT-*`, `BE-*`, `FE-*` task items, zero `Given / When / Then` blocks, and zero API schemas.
- Verify every URL in the draft maps to an existing file on disk.
- Verify all 4 `<div dir="rtl">` blocks have a blank line immediately after the opening tag and immediately before `</div>`.
- Verify every checklist item and bullet inside `<div dir="rtl">` starts with a Persian word (`تسک`, `تست`, `پیش‌شرط (Given):`, `اقدام (When):`, `خروجی مورد انتظار (Then):`), with zero bare English/ID-leading lines.
- Verify `.tmp/` is ignored by git (`git check-ignore -q .tmp/gh-issue-<feature_slug>.md`).
- Report the clickable link to `.tmp/gh-issue-<feature_slug>.md` and any omitted (missing) references concisely.
- Always remind the user at the end of execution that `.tmp/gh-issue-<feature_slug>.md` is temporary and should be deleted once pasted into GitHub Projects (or offer to delete it on confirmation).
