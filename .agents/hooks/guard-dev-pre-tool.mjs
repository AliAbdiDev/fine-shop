#!/usr/bin/env node

import path from 'node:path';
import {
  ACTIVE_SLICE_FILE,
  DEV_REPORT_REL_DIR,
  emit,
  getDevReportDir,
  getRepoRoot,
  isAuditSessionActive,
  loadJsonIfExists,
  matchesAllowedPattern,
  readStdinJson,
  toPosixRelPath,
} from './dev-utils.mjs';

const FORBIDDEN_EDIT_PATTERNS = [
  {
    test: (rel) => rel === 'src/app/breakpoints.generated.css',
    reason:
      'Blocked direct edit to generated file src/app/breakpoints.generated.css. Edit src/core/constants/breakpoints.json and run `pnpm breakpoints-sync`.',
  },
  {
    test: (rel) => rel === 'public/mockServiceWorker.js',
    reason:
      'Blocked direct edit to generated file public/mockServiceWorker.js. Regenerate via `pnpm mock-init`.',
  },
  {
    test: (rel) => /(?:^|\/)\.env(?:\.[^/]+)?$/.test(rel),
    reason: 'Blocked edit to .env* file for secret protection. Ask the user to modify environment files manually.',
  },
  {
    test: (rel) => rel === 'package-lock.json' || rel === 'yarn.lock',
    reason: 'Blocked non-pnpm lockfile creation/edit. This repository strictly uses pnpm.',
  },
];

const ALWAYS_ALLOWED_WITH_SLICE_LOCK = [
  `${DEV_REPORT_REL_DIR}/**`,
  '.agents/plans/**',
  '.tmp/**',
];

function checkCommandPolicy(commandLine) {
  if (typeof commandLine !== 'string' || !commandLine.trim()) {
    return { decision: 'allow' };
  }

  const trimmed = commandLine.trim();

  // Block destructive git operations unconditionally.
  const destructiveGit = [
    { re: /\bgit\s+reset\s+--hard\b/i, label: 'git reset --hard' },
    { re: /\bgit\s+push\b[^\n;&|]*\s(?:--force(?:-with-lease)?|-f)\b/i, label: 'git push --force' },
    { re: /\bgit\s+clean\b[^\n;&|]*\s-[a-z]*f/i, label: 'git clean -f' },
  ];
  for (const rule of destructiveGit) {
    if (rule.re.test(trimmed)) {
      return {
        decision: 'deny',
        reason: `Blocked destructive git command (${rule.label}). Ask the user before running destructive history/worktree operations.`,
      };
    }
  }

  // Block shell mutations targeting forbidden generated/sensitive files.
  if (
    /\b(?:Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|tee)\b|>>?/i.test(trimmed) &&
    /(?:breakpoints\.generated\.css|mockServiceWorker\.js|package-lock\.json|yarn\.lock|(?:^|[\s/\\'"`])\.env(?:\.[A-Za-z0-9_-]+)?(?:$|[\s'"`]))/i.test(trimmed)
  ) {
    return {
      decision: 'deny',
      reason: 'Blocked shell write targeting a protected file (.env*, generated CSS/MSW worker, or non-pnpm lockfile).',
    };
  }

  // Block wrong package managers.
  if (/\b(?:npm|yarn)\s+(?:install|i|add|remove|uninstall|ci)\b/i.test(trimmed)) {
    return {
      decision: 'deny',
      reason: 'Blocked npm/yarn package mutation. This repository strictly uses pnpm.',
    };
  }

  // Require user confirmation for pnpm dependency changes (AGENTS.md Rule 6).
  if (/\bpnpm\s+(?:add|remove|uninstall|update|up)\b/i.test(trimmed) || /\bpnpm\s+install\s+(?!(--frozen-lockfile\b|--offline\b|--prefer-offline\b|--ignore-scripts\b|-D\b\s*$))[^\s-]+/i.test(trimmed)) {
    return {
      decision: 'ask',
      reason: 'Installing, removing, or updating dependencies requires explicit user approval (AGENTS.md Rule 6).',
    };
  }

  return { decision: 'allow' };
}

function checkFileEditPolicy(relPath, repoRoot, conversationId) {
  if (!relPath) {
    return { decision: 'allow' };
  }

  for (const rule of FORBIDDEN_EDIT_PATTERNS) {
    if (rule.test(relPath)) {
      return { decision: 'deny', reason: rule.reason };
    }
  }

  // Session-scoped slice lock: ONLY enforced when active-slice.json belongs to this conversation.
  const activeSlicePath = path.join(getDevReportDir(repoRoot), ACTIVE_SLICE_FILE);
  const activeSlice = loadJsonIfExists(activeSlicePath);
  if (!activeSlice || !Array.isArray(activeSlice.allowedPaths)) {
    return { decision: 'allow' };
  }

  const lockOwner = typeof activeSlice.conversationId === 'string' && activeSlice.conversationId.trim()
    ? activeSlice.conversationId.trim()
    : null;
  if (lockOwner && conversationId && lockOwner !== conversationId) {
    return { decision: 'allow' };
  }

  if (ALWAYS_ALLOWED_WITH_SLICE_LOCK.some((pat) => matchesAllowedPattern(relPath, pat))) {
    return { decision: 'allow' };
  }

  const isAllowed = activeSlice.allowedPaths.some((pat) => matchesAllowedPattern(relPath, pat));
  if (isAllowed) {
    return { decision: 'allow' };
  }

  const sliceLabel = activeSlice.slice || 'active slice';
  return {
    decision: 'deny',
    reason:
      `Scope lock blocked edit to "${relPath}" (outside approved paths for "${sliceLabel}"). ` +
      'Stop immediately, explain to the user WHY this file is related to the current slice, and ask permission before updating active-slice.json.',
  };
}

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  // Yield completely when RAM/CPU read-only audit session is active.
  if (isAuditSessionActive(repoRoot)) {
    emit({ decision: 'allow' });
    return;
  }

  const toolCall = payload.toolCall || {};
  const toolName = String(toolCall.name || '').toLowerCase();
  const args = toolCall.args || {};

  if (toolName === 'run_command') {
    const commandLine = args.CommandLine || args.commandLine || '';
    emit(checkCommandPolicy(commandLine));
    return;
  }

  if (toolName === 'edit_file' || toolName === 'write_file') {
    const targetPath = args.Path || args.path || '';
    const relPath = toPosixRelPath(repoRoot, targetPath);
    emit(checkFileEditPolicy(relPath, repoRoot, payload.conversationId));
    return;
  }

  emit({ decision: 'allow' });
}

main();
