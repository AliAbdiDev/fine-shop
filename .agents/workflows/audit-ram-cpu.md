---
description: Run a strictly read-only Next.js server RAM and CPU audit using the isolated telemetry harness and specialist agent.
---

# /audit-ram-cpu Workflow

Execute this workflow strictly in order while keeping application source code 100% untouched.

## Steps

1. **Verify production build exists** (do not modify source code):
   - Confirm `.next/` exists at the repository root. If missing, stop and tell the user to run `pnpm build` first.

2. **Activate the audit session lock**:
   - Create `.agents/reports/ram-cpu/.audit-active` so the mechanical hooks (`PreToolUse`, `PostToolUse`, `Stop`) enforce strict read-only auditing for this session:
     ```powershell
     New-Item -ItemType Directory -Force -Path ".agents/reports/ram-cpu" | Out-Null; Set-Content -Path ".agents/reports/ram-cpu/.audit-active" -Value (Get-Date -Format o)
     ```

3. **Run the `nextjs-ram-cpu-auditor` specialist workflow**:
   - Step 1: Execute `node .agents/tools/ram-cpu-auditor/run-audit.mjs`.
   - Step 2: Read `.agents/reports/ram-cpu/perf-report.json` (and `.agents/reports/ram-cpu/profile-summary.json` if `verdict` is `FAIL`).
   - Step 3: Read only the suspect files referenced by the telemetry/profile summary (never edit app code).
   - Step 4: Write `.agents/reports/ram-cpu/latest-report.md` in Persian (technical identifiers in English) containing `Run Metadata`, `Telemetry Table`, `Verified Root Causes`, and `Proposed Patches (NOT APPLIED)`.

4. **Ensure lock cleanup via the `Stop` gate**:
   - The `Stop` hook (`.agents/hooks/gate-stop.mjs`) validates all four contract gates (`perf-report.json` freshness & `sha256`, required report sections, verbatim metric/runId match, and zero modified files outside `.agents/`) and removes `.agents/reports/ram-cpu/.audit-active` automatically once all gates pass.
