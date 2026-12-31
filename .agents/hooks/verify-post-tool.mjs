#!/usr/bin/env node

import {
  emit,
  getAuditWorkspaceViolations,
  getRepoRoot,
  isAuditActive,
  readStdinJson,
} from './audit-utils.mjs';

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  if (!isAuditActive(payload, repoRoot)) {
    emit({});
    return;
  }

  let violatingLines = [];
  try {
    violatingLines = getAuditWorkspaceViolations(repoRoot);
  } catch {
    emit({});
    return;
  }

  if (violatingLines.length > 0) {
    emit({
      overwriteResult:
        `BLOCKING ERROR (RAM/CPU Auditor PostToolUse Guard): Detected modified/untracked files outside .agents/reports/ram-cpu/. HALT IMMEDIATELY and do not make further edits.\n` +
        violatingLines.slice(0, 20).join('\n'),
    });
    return;
  }

  emit({});
}

main();
