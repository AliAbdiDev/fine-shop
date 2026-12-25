---
name: nextjs-ram-cpu-auditor
description: >-
  Diagnostic decision matrix and read-only triage runbook for Next.js server
  RAM leaks, native buffer growth, high-cardinality cache leaks, idle CPU
  spikes, orphan handles, and event-loop blocking. Use during
  nextjs-ram-cpu-auditor runs or /audit-ram-cpu investigations.
---

# Next.js Server RAM & CPU Diagnostic Matrix

Use this matrix strictly with verified runtime data from `.agents/reports/ram-cpu/perf-report.json` and `.agents/reports/ram-cpu/profile-summary.json`.

## Symptom -> Root Cause -> Code Patterns -> Verification

| Telemetry Symptom | Likely Next.js Root Cause | Exact Code Patterns to Inspect | Verification Criteria |
| :--- | :--- | :--- | :--- |
| `wave1ToWave2HeapMB > 15` | Unbounded module-scoped cache or high-cardinality URL/query memoization | `new Map()`, `new Set()`, global `Record<string, ...>`, React `cache()` keyed on raw query strings, `unstable_cache` with unbounded tags/keys, growing arrays in module scope, `globalThis.*` caches without LRU/TTL eviction | `wave1ToWave2HeapMB <= 15` after adding bounded LRU eviction or removing module-level retention |
| `wave1ToWave2ArrayBuffersMB > 15` | Native Buffer / unconsumed Fetch or Stream body / image processing buffer leak | Unconsumed `res.body`, missing `body.cancel()`, `Buffer.concat` on large payloads in module scope, `sharp`/WASM/canvas pipelines retaining buffers, unclosed `ReadableStream` or `TransformStream` | `wave1ToWave2ArrayBuffersMB <= 15` across two identical 20s waves |
| `wave1ToWave2RssMB > 30` (with `wave1ToWave2HeapMB <= 15`) | Native addon memory leak, TLS/socket pool retention, or high-churn allocator fragmentation | Native C++ addons, custom `http.Agent` / `https.Agent` without `maxSockets`/`freeSocketTimeout`, repeated `Worker` creation without `terminate()`, large temporary strings/buffers forcing OS heap expansion | `wave1ToWave2RssMB <= 30` after cooldown |
| `idleCpuDeltaMs > 80` | Runaway timer, polling loop, or CPU-heavy background work running during zero traffic | `setInterval(...)` without cleanup, recursive `setTimeout`, `chokidar`/file watchers left open in server code, open SSE/WebSocket heartbeats, cron jobs initialized on module import inside request paths | `idleCpuDeltaMs <= 80` during 4s zero-traffic window |
| `activeHandlesDrift > 0` | Orphan sockets, timers, watchers, or child processes left alive after requests finish | `spawn`/`fork` without `kill()`, `EventEmitter` listeners attached per request without `removeListener`/`once`, unclosed DB/Redis clients created inside route handlers instead of singleton pool | `activeHandlesDrift <= 0` between `baseline` and `afterIdle` |
| `p95LatencyMs > 1500` | Synchronous SSR blocking, heavy rendering, or event-loop starvation | Large `JSON.parse`/`JSON.stringify` on main thread, sync `fs.*Sync` calls in Server Components/routes, catastrophic regexes, large uncompressed SSR payloads, serial `await` waterfalls without streaming | `p95LatencyMs <= 1500` under 10 concurrent connections |
| `error5xxCount > 0` | Unhandled server exceptions, failed upstream calls, or exhausted memory/handles | Uncaught rejections in Server Components, missing error boundaries / `try-catch` in route handlers, bad query parameter handling for `?q=audit_w*` | `error5xxCount === 0` across both load waves |
| `exitCode === 134` | V8 JavaScript heap Out-Of-Memory (reached `--max-old-space-size=512`) | Severe unbounded accumulation in V8 heap during SSR/data fetching | Clean exit (`0`) with `wave1ToWave2HeapMB <= 15` |
| `exitCode === 137` | OS/container OOM-kill (`SIGKILL`) due to RSS/native memory exhaustion | Runaway native buffers, unbounded child processes, or sharp/WASM spikes | Clean exit (`0`) with `wave1ToWave2RssMB <= 30` |

## Required Read-Only Inspection Order

1. Start from `.agents/reports/ram-cpu/profile-summary.json` (`topCpuHotFunctions` and `topHeapAllocationSites`) whenever `verdict === "FAIL"`.
2. Inspect `next.config.*` for cache handlers, image optimization limits, experimental flags, and instrumentation hooks.
3. Inspect `src/instrumentation.ts` (if present) for global timers, MSW servers, or background listeners.
4. Inspect only the suspect route handlers, Server Components, and shared cache/client singletons implicated by the profile summary or telemetry deltas.
5. Do not edit any file. Document findings with exact `file:line` citations and proposed `diff` blocks marked `NOT APPLIED`.
