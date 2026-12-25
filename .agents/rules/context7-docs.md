---
trigger: model_decision
description: Apply when implementing, configuring, upgrading, or debugging external library or framework APIs so current docs from Context7 MCP are used instead of stale training data.
---

# Context7 MCP — Current Package Docs

Use `context7_context7` (`query-docs`) instead of training memory for external package APIs.

## When to Call vs. Skip
- **Call**: unfamiliar APIs, setup/config, version-sensitive/major-version behavior, or after a type/runtime mismatch.
- **Skip**: pure repo logic, trivial syntax, or patterns already verified in the current file/session.

## Token-Efficient Workflow
1. Check the cached ID below; skip `resolve-library-id` when listed.
2. For unlisted packages, call `resolve-library-id` (`libraryName`, `query`) and prefer official/primary docs with the highest benchmark score.
3. Read the exact installed version from `package.json` (never guess) and pass it via `version` (never append it to `libraryId`).
4. Call `query-docs` (`libraryId`, `query`, `version`) with one narrow concept per call (split multi-topic lookups).
5. Reuse fetched docs within the same task; never re-query the same concept.

## Cached Context7 Library IDs
- `next`: `/vercel/next.js`
- `react`: `/reactjs/react.dev`
- `tailwindcss`: `/tailwindlabs/tailwindcss.com`
- `zod`: `/colinhacks/zod`
- `@tanstack/react-query`: `/tanstack/query`
- `@tanstack/react-table`: `/tanstack/table`
- `@tanstack/react-virtual`: `/tanstack/virtual`
- `@base-ui/react`: `/websites/base-ui_react`
- `zustand`: `/websites/zustand_pmnd_rs`
- `nuqs`: `/47ng/nuqs`
- `recharts`: `/websites/recharts_github_io`
- `react-hook-form`: `/react-hook-form/documentation`
- `shadcn`: `/shadcn-ui/ui`
- `msw`: `/mswjs/mswjs.io`
- `vitest`: `/vitest-dev/vitest`
- `axios`: `/axios/axios`
