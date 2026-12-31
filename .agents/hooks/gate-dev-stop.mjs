#!/usr/bin/env node

import path from 'node:path';
import {
  LAST_VERIFY_FILE,
  emit,
  getDevReportDir,
  getRepoRoot,
  getSessionChangedWatchedFiles,
  isAuditSessionActive,
  loadJsonIfExists,
  readStdinJson,
} from './dev-utils.mjs';

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  // Yield to RAM/CPU auditor Stop gate during an audit session.
  if (isAuditSessionActive(repoRoot)) {
    emit({ decision: 'allow' });
    return;
  }

  // Never block user cancellations or loop after a forced continuation.
  if (payload.terminationReason === 'USER_CANCELED' || payload.continuationActive === true) {
    emit({ decision: 'allow' });
    return;
  }

  const conversationId = payload.conversationId || 'default';
  let changedFiles = {};
  try {
    changedFiles = getSessionChangedWatchedFiles(repoRoot, conversationId);
  } catch {
    emit({ decision: 'allow' });
    return;
  }

  const changedList = Object.keys(changedFiles).sort();
  if (changedList.length === 0) {
    emit({ decision: 'allow' });
    return;
  }

  const verifyPath = path.join(getDevReportDir(repoRoot), LAST_VERIFY_FILE);
  const lastVerify = loadJsonIfExists(verifyPath);
  const verifyCmd = 'node .agents/tools/fine-shop-engineer/verify-task.mjs --full';

  if (!lastVerify) {
    emit({
      decision: 'continue',
      reason:
        `Stop blocked: ${changedList.length} watched file(s) changed (${changedList.slice(0, 6).join(', ')}), ` +
        `but .agents/reports/dev/last-verify.json does not exist. Run \`${verifyCmd}\` and fix any failures before finishing.`,
    });
    return;
  }

  if (lastVerify.status !== 'PASS') {
    const firstFailures = Array.isArray(lastVerify.failures)
      ? lastVerify.failures.slice(0, 5).join('\n- ')
      : 'See last-verify.json';
    emit({
      decision: 'continue',
      reason:
        `Stop blocked: last verification status is "${lastVerify.status}". Fix failures and re-run \`${verifyCmd}\`:\n- ${firstFailures}`,
    });
    return;
  }

  const verifiedSigs = lastVerify.fileSignatures && typeof lastVerify.fileSignatures === 'object'
    ? lastVerify.fileSignatures
    : {};
  const staleFiles = changedList.filter((relPath) => verifiedSigs[relPath] !== changedFiles[relPath]);

  if (staleFiles.length > 0) {
    emit({
      decision: 'continue',
      reason:
        `Stop blocked: file(s) changed after the last PASS verification (${staleFiles.slice(0, 8).join(', ')}). ` +
        `Re-run \`${verifyCmd}\` before finishing.`,
    });
    return;
  }

  emit({ decision: 'allow' });
}

main();
