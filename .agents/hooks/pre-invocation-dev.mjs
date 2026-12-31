#!/usr/bin/env node

import {
  emit,
  getLiveMetaPath,
  getLiveMetaSnapshot,
  getRepoRoot,
  isAuditSessionActive,
  loadJsonIfExists,
  readStdinJson,
  writeJsonFile,
} from './dev-utils.mjs';

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  if (isAuditSessionActive(repoRoot)) {
    emit({});
    return;
  }

  // Debounce: only check metadata drift on the first invocation of a user turn.
  if (typeof payload.invocationNum === 'number' && payload.invocationNum !== 0) {
    emit({});
    return;
  }

  const conversationId = payload.conversationId || 'default';
  const metaPath = getLiveMetaPath(repoRoot, conversationId);
  const previous = loadJsonIfExists(metaPath);
  const current = getLiveMetaSnapshot(repoRoot);

  if (!previous) {
    try {
      writeJsonFile(metaPath, {
        conversationId,
        updatedAt: new Date().toISOString(),
        ...current,
      });
    } catch {
      // Ignore write failures in read-only edge cases.
    }
    emit({});
    return;
  }

  const changed = [];
  if (previous.gitHead !== current.gitHead) changed.push('git HEAD');
  if (previous.packageJsonHash !== current.packageJsonHash) changed.push('package.json');
  if (previous.breakpointsHash !== current.breakpointsHash) changed.push('breakpoints.json');

  if (changed.length === 0) {
    emit({});
    return;
  }

  try {
    writeJsonFile(metaPath, {
      conversationId,
      updatedAt: new Date().toISOString(),
      ...current,
    });
  } catch {
    // Ignore write failures in read-only edge cases.
  }

  emit({
    injectSteps: [
      {
        systemMessage: {
          systemMessage:
            `Live project metadata changed mid-session (${changed.join(', ')}). ` +
            'Re-run `node .agents/tools/fine-shop-engineer/live-map.mjs` before planning or editing.',
        },
      },
    ],
    terminationBehavior: '',
  });
}

main();
