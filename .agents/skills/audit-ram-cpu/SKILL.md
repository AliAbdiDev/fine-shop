---
name: audit-ram-cpu
description: Run a strictly read-only Next.js server RAM and CPU audit using the isolated telemetry harness, baseline workspace snapshot, and mechanical read-only hooks.
---

# /audit-ram-cpu Skill

Execute this runbook strictly in order while keeping application source code 100% untouched.

## Steps

1. **Verify production build exists** (do not modify source code):
   - Confirm `.next/` exists at the repository root. If missing, stop and tell the user to run `pnpm build` first.

2. **Activate the audit session lock and baseline snapshot**:
   - Run the shared hook helper so pre-existing dirty files are recorded before the audit starts and mechanical hooks (`PreToolUse`, `PostToolUse`, `Stop`) only flag changes made during the audit:
     ```bash
     node .agents/hooks/audit-utils.mjs --write-baseline
     ```

3. **Run the `nextjs-ram-cpu-auditor` specialist workflow**:
   - Step 1: Execute `node .agents/tools/ram-cpu-auditor/run-audit.mjs`.
   - Step 2: Read `.agents/reports/ram-cpu/perf-report.json` (and `.agents/reports/ram-cpu/profile-summary.json` if `verdict` is `FAIL`).
   - Step 3: Read only the suspect files referenced by the telemetry/profile summary (never edit app code).
   - Step 4: Write `.agents/reports/ram-cpu/latest-report.md` in Persian (technical identifiers in English) containing `Run Metadata`, `Telemetry Table`, `Verified Root Causes`, and `Proposed Patches (NOT APPLIED)`.

4. **Ensure lock cleanup via the `Stop` gate**:
   - The `Stop` hook (`.agents/hooks/gate-stop.mjs`) validates all four contract gates (`perf-report.json` freshness & `sha256`, required report sections, verbatim metric/runId match, and zero new/changed files outside `.agents/reports/ram-cpu/`) and removes both `.audit-active` and `.audit-baseline.json` automatically once all gates pass.
