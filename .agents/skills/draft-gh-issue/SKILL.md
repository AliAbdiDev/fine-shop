---
name: draft-gh-issue
description: Project finalized vertical-slice feature docs into a temporary, copy-paste-ready GitHub Project Issue draft (.tmp/gh-issue-<slug>.md) with 1 Parent Issue + 3 Sub-Issues using the gh-issue-projector skill.
---

# /draft-gh-issue Skill

Execute this runbook strictly in order without modifying any source documentation, existing skills, or application code.

## Steps

1. **Read `feature_slug` and check User Story / AC gate:**
   - Extract `feature_slug` from the user prompt (corresponding to `features/<feature_slug>/`). If omitted, ask the user before proceeding.
   - Check whether the user explicitly provided the product-focused **User Story** and **Acceptance Criteria (AC)**. If either is missing, **stop and ask the user to provide them** before generating `.tmp/gh-issue-<feature_slug>.md` (never synthesize or copy technical domain statements into the User Story or AC).

2. **Verify target folder and available docs:**
   - Check that `features/<feature_slug>/` exists (in the workspace or the explicitly provided docs root) and inspect which spec, task, domain, and ADR files are present.

3. **Run the `gh-issue-projector` skill:**
   - Read and follow `.agents/skills/gh-issue-projector/SKILL.md` to generate `.tmp/gh-issue-<feature_slug>.md` with **4 clearly delimited, RTL-wrapped copy-paste sections** separated by `---`:
     1. **Parent Issue Description** (`<!-- START: PARENT ISSUE -->` ... `<!-- END: PARENT ISSUE -->`)
     2. **Sub-Issue 1 — Backend** (`<!-- START: SUB-ISSUE 1 - BACKEND -->` ... `<!-- END: SUB-ISSUE 1 - BACKEND -->`)
     3. **Sub-Issue 2 — Frontend** (`<!-- START: SUB-ISSUE 2 - FRONTEND -->` ... `<!-- END: SUB-ISSUE 2 - FRONTEND -->`)
     4. **Sub-Issue 3 — Tests & QA** (`<!-- START: SUB-ISSUE 3 - TESTS -->` ... `<!-- END: SUB-ISSUE 3 - TESTS -->`)
   - Use verified GitHub blob links only (never guess a fallback repo URL).
   - Verify `.tmp/` is ignored by git (`git check-ignore -q .tmp/gh-issue-<feature_slug>.md`).

4. **Self-verification before finishing:**
   - Verify that **Section 1 (Parent Issue)** contains **zero** `T-BE`, `T-FE`, `T-INT` items, **zero** implementation tasks (`BE-*`, `FE-*`), **zero** `Given / When / Then` blocks, and **zero** API schemas.
   - Verify that all 4 `<div dir="rtl">` blocks have a blank line immediately after `<div dir="rtl">` and immediately before `</div>`.
   - Verify that every GitHub blob URL maps to an existing file on disk.

5. **Report and remind about cleanup:**
   - Report the generated file path (`.tmp/gh-issue-<feature_slug>.md`).
   - List which reference files were linked and which were skipped/omitted (if any).
   - Remind the user that the file is temporary and should be deleted after pasting into GitHub Projects (or offer to delete it on confirmation).
