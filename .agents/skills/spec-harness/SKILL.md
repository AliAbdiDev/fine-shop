---
name: spec-harness
description: >-
  Turns a feature idea, PRD, or raw notes into 6 strictly separated, validated
  engineering documents in Persian (ADR, domain rules, backend requirements,
  backend tasks, frontend tasks, test tasks) under docs/ using an explicit
  Ambiguity Gate and a deterministic Node.js validator. Use when the user asks
  to spec a feature, write an ADR or domain rules, break down backend/frontend/test
  tasks, or run spec-harness. Do NOT use for coding implementation, bug fixes,
  code reviews, or quick one-off Q&A.
---

# Spec Harness — Gated Engineering Documentation

## Operating Principles

1. **Strict Separation of Concerns (Zero Duplication):**
   - **ADR** = ONLY architectural decisions, context, rejected alternatives, and non-negotiable consequences ("Why").
   - **Domain** = ONLY living business rules and current system truth ("What is true now"). No stories, no "why" debates.
   - **Backend Requirements** = Per-operation inputs, invariants, outputs, status/warning codes, and explicit handoff of internal DB/query implementation ("Contract & Rules per Operation").
   - **Backend Tasks** = Outcome-driven, ordered technical tasks with concrete verification criteria (`معیار تحقق`). Never vague tasks like "implement X".
   - **Frontend Tasks** = Outcome-driven UI, state, and UX-edge-case tasks aligned with the API contract and Mock-first parallel work, plus compact UX Copy table.
   - **Test Tasks** = Concrete, traceable test cases split into Backend, Frontend, and Integration/Edge Cases, mapped to domain invariants and operation IDs.
2. **Cross-Reference, Don't Copy:** Reference ADR IDs and domain file paths instead of repeating paragraphs.
3. **Language Rule:** All generated documents MUST be written in clear, technical Persian (`fa-IR`). Keep code identifiers, file paths, HTTP methods, JSON keys, and enum codes in English.
4. **Token-Saving Read Budget:** NEVER scan the whole repository or application code. Only list filenames in `docs/adr/` and `docs/domain/`, and read ONLY:
   - (a) the relevant domain file if it already exists,
   - (b) `docs/api-conventions.md` if it exists,
   - (c) the last ADR filename to compute the next sequential number (`NNN`),
   - (d) any file explicitly `@`-mentioned by the user.
5. **Black-Box Scripts:** Execute `.agents/skills/spec-harness/scripts/validate-specs.mjs` directly (or with `--help`). NEVER read the script's source code into context.
6. **No Task Checkboxes:** Never use Markdown checkboxes (`- [ ]`) in `backend-tasks.md`, `frontend-tasks.md`, or `test-tasks.md`; use plain bullets (`-`) because tasks are moved to GitHub Projects separately.
7. **RTL-Safe Line Starts:** Every prose line, heading, bullet, and table row in generated Persian docs MUST start with a Persian word (excluding YAML frontmatter, fenced code blocks, horizontal rules, and table separator rows) to preserve RTL layout in Obsidian and VS Code.
8. **Outcome-Driven Backend Specs:** In `backend-requirements.md` and `backend-tasks.md`, specify ONLY observable outputs, API contracts, and business invariants; never prescribe internal DB tables, column names, ORM models, shared service structures, transactions, or cron/management-command mechanisms.
9. **Explain Every New Data Field:** Whenever a document introduces a field not present in the existing contract/model, add a dedicated table explaining (a) what the field is, (b) how it differs from similar existing fields, and (c) why it is necessary.
10. **Minimal Inline Backticks in Prose:** Avoid wrapping every field name, type, value, or number in inline backticks inside Persian sentences or bullets (causes cramped, hard-to-read RTL pill clutter in Obsidian/VS Code); reserve backticks for code blocks, HTTP endpoints, and identifiers only when strictly needed.
11. **Self-Contained Backend Requirements & Optional Backend Tasks:** Write `backend-requirements.md` so the backend developer needs ONLY `backend-requirements.md` and `test-tasks.md` (include a brief summary of core domain rules and exact definitions/triggers for every status/warning code directly inside it; treat ADR/domain links as optional references). Explicitly mark `backend-tasks.md` as optional suggested tasks from the team lead.
12. **Blank Line Between List Items:** Always leave a blank line between consecutive bullet items (`- ...`) and consecutive numbered list items (`1. ...`, `2. ...`, including indented sub-lists) in generated documents for readability in Obsidian and VS Code.
13. **Opening Mental-Model Section (ایجاد ذهنیت):** Start substantive specs (especially `backend-requirements.md` and domain docs) with a concise `## ایجاد ذهنیت` section that states the author's core perspective and defines critical or potentially ambiguous terms (e.g., catalog, snapshot, idempotent, default variant) so readers share the same mental model from line one.
14. **Plain Language Across All Docs:** Write every section in simple, clear, everyday technical Persian understandable on the first read — avoid opaque phrasing or unnecessary jargon.
15. **Per-API Context & Intent:** In `backend-requirements.md`, start every operation with plain-language `کجا و چرا استفاده می‌شود` (when/where it is called and why it exists) and `چه کسی می‌تواند صدا بزند` (access rule in simple words).

#### Communication & Question Clarity Protocol (Mandatory)
Whenever communicating with the user or asking questions in Phase 1 (or mid-execution), strictly follow these rules:
1. Plain, Natural Persian: Write in clear, direct, conversational technical Persian (`fa-IR`) with proper half-spaces (نیم‌فاصله). Avoid robotic translations, stiff formality, academic jargon, or vague buzzwords. Put English technical terms in parentheses only when strictly necessary.
2. Concrete Scenarios Over Abstract Terms: Frame every question around a real user or system scenario rather than abstract theory.
3. One Decision Per Question: Never bundle two questions together with "و". Each numbered item must ask for exactly ONE concrete decision.
4. Strict 4-Part Compact Format (max 6 lines per question):
   - **موضوع (Topic):** A 2–4 word bold title.
   - **سوال و سناریو (Scenario):** One clear sentence describing the real situation and what this decision affects (UI, API, or DB rule).
   - **گزینه‌ها (Options):** 2–3 short options (`الف / ب / ج`), each with a 5–10 word trade-off/impact.
   - **پیشنهاد (Recommendation):** Your engineering default and a 1-line reason.
5. No Wall of Text: Do not lecture, pad answers, or repeat back what the user already stated.
6. Style Calibration (Follow this contrast strictly):
   - BAD (Vague & Academic): "لطفاً استراتژی مدیریت همزمانی (Concurrency) و سیاست نامعتبرسازی کش را در عملیات ویرایش سبد مشخص کنید."
   - GOOD (Clear & Concrete):
     "**۱. کلیک سریع روی دکمه افزایش تعداد**
     اگر کاربر ۳ بار پشت‌سرهم روی «+» بزند و اینترنتش کند باشد، سرور چطور باید عدد نهایی را ثبت کند؟ (اثر روی قرارداد API)
     - **الف)** ارسال عدد نهایی بعد از یک مکث کوتاه (ساده، بدون خطای دو برابر شدن)
     - **ب)** ارسال تک‌تک `+1`ها به سرور (ساده‌تر در فرانت، ریسک خطا در اینترنت ضعیف)
     - **پیشنهاد:** گزینه **الف**، چون با تکرار درخواست عدد خراب نمی‌شود."

---

## 4-Phase Gated State Machine

### Phase 0: Scoped Context Intake
- List filenames inside `docs/adr/` and `docs/domain/` (if those directories exist) and check whether `docs/api-conventions.md` exists.
- Compute the next ADR number (`NNN`, 3-digit zero-padded; start at `001` if `docs/adr/` is empty or missing).
- Determine whether the target domain file exists (update surgically) or is new (create).

### Phase 1: Ambiguity Gate (Mandatory Before Writing Any Doc)
Audit the user's input for missing engineering decisions across:
1. Domain invariants, limits, permissions, and ownership
2. State transitions & lifecycle (e.g., expiration, cancellation, concurrency, guest vs. auth)
3. Failure modes, partial failures, and warning/error codes
4. API contract boundaries & sync strategy
5. Architectural trade-offs requiring an ADR

- **If ANY ambiguity exists:**
  - STOP immediately. Do NOT create or edit any file yet.
  - Ask ONE concise, numbered batch of 3 to 7 high-leverage questions in Persian.
  - Every question batch MUST follow the `Communication & Question Clarity Protocol` (4-part compact format with options `الف / ب / ج` and `پیشنهاد: ...`) so the user can reply rapidly (e.g., `1-الف، 2-ب`).
  - Wait for the user's reply before advancing.
- **Mid-Execution Micro-Gate:** If a genuine blocking ambiguity surfaces while drafting a later file, pause and ask at most 1–2 targeted questions using the exact same 4-part format from the `Communication & Question Clarity Protocol` before continuing. Never silently invent business rules.

### Phase 2: Sequential Artifact Generation (Progressive Template Loading)
Generate files one by one in this exact order. Before writing each file, read ONLY its corresponding template from `.agents/skills/spec-harness/templates/`:

1. **ADR** -> `docs/adr/NNN-<kebab-slug>.md` (template: `templates/adr.md`)
   - If no genuine architectural trade-off exists, explicitly confirm skipping ADR and note `ADR: None`.
2. **Domain Rules** -> `docs/domain/<domain-slug>.md` (template: `templates/domain.md`)
   - Create new or make minimal surgical edits to the existing living doc without rewriting unrelated sections.
3. **Backend Operation Requirements** -> `docs/features/<feature-slug>/backend-requirements.md` (template: `templates/backend-requirements.md`)
4. **Backend Technical Tasks** -> `docs/features/<feature-slug>/backend-tasks.md` (template: `templates/backend-tasks.md`)
5. **Frontend Technical Tasks** -> `docs/features/<feature-slug>/frontend-tasks.md` (template: `templates/frontend-tasks.md`)
6. **Test Tasks (Both Sides)** -> `docs/features/<feature-slug>/test-tasks.md` (template: `templates/test-tasks.md`)

### Phase 3: Deterministic Verification Gate
Run the validator as a black box (use `--help` if flags are needed; do NOT read its source). Pass `--docs-root <path>` when specs live in an external vault (e.g. Obsidian), and optionally `--strict` to fail on warnings (`RTL`, list blank lines, `## ایجاد ذهنیت`):

```bash
node .agents/skills/spec-harness/scripts/validate-specs.mjs --feature <feature-slug> --domain <domain-slug> [--adr <adr-filename>] [--docs-root <path>] [--strict]
```

Validator contract summary:
- Plain bullet tasks (`- **تسک [BE-01]:**`, `- **تسک [FE-01]:**`) are expected per Rule 6, each containing `معیار تحقق`.
- `backend-requirements.md` must include `چه کسی می‌تواند صدا بزند` (or legacy `احراز هویت و دسترسی`) plus request/invariant/response/error/boundary fields.
- Domain file lookup checks `<docs-root>/domain/<slug>.md` first and falls back to `<docs-root>/domains/<slug>.md`.
- If exit code is non-zero, read ONLY the reported `[FAIL]` (and `[WARN]` in `--strict` mode) lines, fix ONLY the failing file(s), and re-run (max 2 retries).
- Finish with a compact Persian summary table listing each created/updated file path and the validator status (`PASS`).
