#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..', '..');

export const DEV_REPORT_REL_DIR = '.agents/reports/dev';
export const AUDIT_LOCK_REL_PATH = '.agents/reports/ram-cpu/.audit-active';
export const ACTIVE_SLICE_FILE = 'active-slice.json';
export const LAST_VERIFY_FILE = 'last-verify.json';

export const WATCHED_PREFIXES = ['src/', 'scripts/'];
export const WATCHED_EXACT_FILES = new Set([
  'package.json',
  'eslint.config.mjs',
  'tsconfig.json',
  'vitest.config.ts',
  'next.config.ts',
  'components.json',
]);

export function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function emit(result) {
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

export function getRepoRoot(payload) {
  if (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) {
    return path.resolve(payload.workspacePaths[0]);
  }
  if (typeof payload.cwd === 'string' && payload.cwd.trim()) {
    return path.resolve(payload.cwd);
  }
  return DEFAULT_REPO_ROOT;
}

export function getDevReportDir(repoRoot) {
  return path.join(repoRoot, '.agents', 'reports', 'dev');
}

export function isAuditSessionActive(repoRoot) {
  return fs.existsSync(path.join(repoRoot, AUDIT_LOCK_REL_PATH));
}

export function sanitizeConversationId(conversationId) {
  if (typeof conversationId !== 'string' || !conversationId.trim()) return 'default';
  return conversationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

export function toPosixRelPath(repoRoot, targetPath) {
  const abs = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(repoRoot, targetPath);
  const rel = path.relative(repoRoot, abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return null;
  }
  return rel.replace(/\\/g, '/');
}

export function isWatchedPath(relPath) {
  if (!relPath) return false;
  if (WATCHED_EXACT_FILES.has(relPath)) return true;
  return WATCHED_PREFIXES.some((prefix) => relPath.startsWith(prefix));
}

export function computeFileSignature(repoRoot, relPath) {
  const absPath = path.join(repoRoot, relPath);
  try {
    const stat = fs.statSync(absPath);
    if (!stat.isFile()) return 'non-file';
    const hash = crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
    return `${stat.size}:${hash}`;
  } catch {
    return 'deleted';
  }
}

export function computeFileHashOrMissing(absPath) {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
  } catch {
    return 'missing';
  }
}

export function getGitHead(repoRoot) {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

export function getLiveMetaSnapshot(repoRoot) {
  return {
    gitHead: getGitHead(repoRoot),
    packageJsonHash: computeFileHashOrMissing(path.join(repoRoot, 'package.json')),
    breakpointsHash: computeFileHashOrMissing(
      path.join(repoRoot, 'src', 'core', 'constants', 'breakpoints.json'),
    ),
  };
}

/**
 * Returns a plain object mapping repo-relative POSIX path -> signature
 * for all dirty/staged/renamed/untracked files matching a filter predicate.
 */
export function getDirtyFileSignatures(repoRoot, filterFn = () => true) {
  const raw = execFileSync('git', ['status', '--porcelain=v1', '-z', '-uall'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });

  const entries = raw.split('\0');
  const result = {};

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry || entry.length < 4) continue;

    const status = entry.slice(0, 2);
    const filePath = entry.slice(3).replace(/\\/g, '/');

    if (status[0] === 'R' || status[0] === 'C') {
      i += 1;
      const origPath = (entries[i] || '').replace(/\\/g, '/');
      if (origPath && filterFn(origPath)) {
        result[origPath] = computeFileSignature(repoRoot, origPath);
      }
    }

    if (filterFn(filePath)) {
      result[filePath] = computeFileSignature(repoRoot, filePath);
    }
  }

  return result;
}

export function getBaselinePath(repoRoot, conversationId) {
  return path.join(
    getDevReportDir(repoRoot),
    `session-baseline-${sanitizeConversationId(conversationId)}.json`,
  );
}

export function getLiveMetaPath(repoRoot, conversationId) {
  return path.join(
    getDevReportDir(repoRoot),
    `live-meta-${sanitizeConversationId(conversationId)}.json`,
  );
}

export function loadJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

export function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export function getSessionChangedWatchedFiles(repoRoot, conversationId) {
  const current = getDirtyFileSignatures(repoRoot, isWatchedPath);
  const baselineDoc = loadJsonIfExists(getBaselinePath(repoRoot, conversationId));
  if (!baselineDoc || !baselineDoc.files || typeof baselineDoc.files !== 'object') {
    return current;
  }

  const baseline = baselineDoc.files;
  const delta = {};

  for (const [relPath, sig] of Object.entries(current)) {
    if (baseline[relPath] !== sig) {
      delta[relPath] = sig;
    }
  }

  // Catch watched files that were dirty at session start and reverted/deleted during the session.
  for (const relPath of Object.keys(baseline)) {
    if (!(relPath in current)) {
      delta[relPath] = computeFileSignature(repoRoot, relPath);
    }
  }

  return delta;
}

export function matchesAllowedPattern(relPath, pattern) {
  const normalizedPattern = String(pattern || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!normalizedPattern) return false;
  if (normalizedPattern.endsWith('/**')) {
    return relPath.startsWith(normalizedPattern.slice(0, -2));
  }
  if (normalizedPattern.endsWith('/*')) {
    const dir = normalizedPattern.slice(0, -1);
    if (!relPath.startsWith(dir)) return false;
    return !relPath.slice(dir.length).includes('/');
  }
  if (normalizedPattern.endsWith('/')) {
    return relPath.startsWith(normalizedPattern);
  }
  return relPath === normalizedPattern;
}
