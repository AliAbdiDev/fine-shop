---
trigger: model_decision
description: Apply when auditing Next.js server RAM usage, memory leaks, native buffer leaks, idle CPU spikes, orphan handles/processes, or running the nextjs-ram-cpu-auditor agent or /audit-ram-cpu workflow.
---

# Next.js RAM & CPU Auditor Invariants

When performing a Next.js server RAM & CPU audit:

1. **Read-Only Discipline**: Never modify application source files (`app/`, `src/`, `pages/`, `components/`, `lib/`, `next.config.*`, `package.json`, `tsconfig.json`). All suggested fixes must be written only as fenced `diff` blocks marked `NOT APPLIED` inside `.agents/reports/ram-cpu/latest-report.md`.
2. **Deterministic Harness Only**: Always collect runtime telemetry via `node .agents/tools/ram-cpu-auditor/run-audit.mjs`. Do not create custom load scripts or inject `/api/__perf_probe` routes into the application.
3. **Evidence-Backed Reporting**: Every claimed root cause must cite both an exact telemetry delta from `.agents/reports/ram-cpu/perf-report.json` and an exact `file:line` location observed via read-only inspection.
4. **Verbatim Metrics**: Copy `runId`, `sha256`, and all numeric deltas (`wave1ToWave2HeapMB`, `wave1ToWave2ArrayBuffersMB`, `idleCpuDeltaMs`, etc.) verbatim from `perf-report.json`.
5. **Session Isolation**: Remove `.agents/reports/ram-cpu/.audit-active` only through the passing `Stop` gate so normal development hooks remain unblocked afterward.
