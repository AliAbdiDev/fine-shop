#!/usr/bin/env node

import {
  emit,
  getBaselinePath,
  getDirtyFileSignatures,
  getLiveMetaPath,
  getLiveMetaSnapshot,
  getRepoRoot,
  isAuditSessionActive,
  isWatchedPath,
  readStdinJson,
  writeJsonFile,
} from './dev-utils.mjs';
import { buildLiveSnapshot, formatCompactLiveMap } from '../tools/fine-shop-engineer/live-map.mjs';

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  if (isAuditSessionActive(repoRoot)) {
    emit({});
    return;
  }

  const conversationId = payload.conversationId || 'default';

  try {
    const baselineFiles = getDirtyFileSignatures(repoRoot, isWatchedPath);
    writeJsonFile(getBaselinePath(repoRoot, conversationId), {
      conversationId,
      createdAt: new Date().toISOString(),
      files: baselineFiles,
    });
  } catch {
    // Non-fatal: continue injecting live map even if git status is unavailable.
  }

  try {
    writeJsonFile(getLiveMetaPath(repoRoot, conversationId), {
      conversationId,
      updatedAt: new Date().toISOString(),
      ...getLiveMetaSnapshot(repoRoot),
    });
  } catch {
    // Non-fatal metadata snapshot error.
  }

  let mapText = '';
  try {
    mapText = formatCompactLiveMap(buildLiveSnapshot(repoRoot));
  } catch (err) {
    emit({});
    return;
  }

  emit({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: mapText,
        },
      },
    ],
  });
}

main();
