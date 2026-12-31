#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..', '..');

export const REPORT_REL_DIR = '.agents/reports/ram-cpu/';
export const LOCK_FILE_NAME = '.audit-active';
export const BASELINE_FILE_NAME = '.audit-baseline.json';

export function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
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

export function getReportDir(repoRoot) {
  return path.join(repoRoot, '.agents', 'reports', 'ram-cpu');
}

export function isAuditActive(payload, repoRoot) {
  if (payload.agentName === 'nextjs-ram-cpu-auditor') return true;
  if (process.env.AGY_AGENT === 'nextjs-ram-cpu-auditor') return true;
  return fs.existsSync(path.join(getReportDir(repoRoot), LOCK_FILE_NAME));
}

export function emit(result) {
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

function hashFileState(repoRoot, relPath) {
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

/**
 * Parses `git status --porcelain=v1 -z -uall` to capture staged, unstaged,
 * renamed, and untracked files safely without quoting or slice bugs.
 */
export function getDirtyFilesOutsideReports(repoRoot) {
  const raw = execFileSync('git', ['status', '--porcelain=v1', '-z', '-uall'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });

  const entries = raw.split('\0');
  const files = new Map();

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry || entry.length < 4) continue;

    const status = entry.slice(0, 2);
    const filePath = entry.slice(3).replace(/\\/g, '/');

    if (status[0] === 'R' || status[0] === 'C') {
      // In -z mode, rename/copy emits the original path as the next NUL-separated entry.
      i += 1;
      const origPath = (entries[i] || '').replace(/\\/g, '/');
      if (origPath && !origPath.startsWith(REPORT_REL_DIR)) {
        files.set(origPath, { status, sig: hashFileState(repoRoot, origPath) });
      }
    }

    if (!filePath.startsWith(REPORT_REL_DIR)) {
      files.set(filePath, { status, sig: hashFileState(repoRoot, filePath) });
    }
  }

  return files;
}

export function loadBaselineSnapshot(repoRoot) {
  const baselinePath = path.join(getReportDir(repoRoot), BASELINE_FILE_NAME);
  if (!fs.existsSync(baselinePath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    if (!parsed || typeof parsed.files !== 'object' || parsed.files === null) return null;
    return parsed.files;
  } catch {
    return null;
  }
}

export function getAuditWorkspaceViolations(repoRoot) {
  const current = getDirtyFilesOutsideReports(repoRoot);
  const baseline = loadBaselineSnapshot(repoRoot);
  const violations = [];

  if (!baseline) {
    for (const [filePath, info] of current.entries()) {
      violations.push(`${info.status} ${filePath}`);
    }
    return violations;
  }

  // Flag any newly dirtied file or any pre-existing dirty file modified/deleted during the audit.
  for (const [filePath, info] of current.entries()) {
    const prev = baseline[filePath];
    if (!prev) {
      violations.push(`${info.status} ${filePath} (new during audit)`);
    } else if (prev.sig !== info.sig || prev.status !== info.status) {
      violations.push(`${info.status} ${filePath} (changed during audit)`);
    }
  }

  // Flag any pre-existing dirty file that disappeared or was reverted during the audit.
  for (const filePath of Object.keys(baseline)) {
    if (!current.has(filePath)) {
      violations.push(`?? ${filePath} (reverted/removed during audit)`);
    }
  }

  return violations;
}

function writeBaselineAndLock(repoRoot) {
  const reportDir = getReportDir(repoRoot);
  fs.mkdirSync(reportDir, { recursive: true });

  const dirty = getDirtyFilesOutsideReports(repoRoot);
  const files = {};
  for (const [filePath, info] of dirty.entries()) {
    files[filePath] = info;
  }

  const now = new Date().toISOString();
  fs.writeFileSync(
    path.join(reportDir, BASELINE_FILE_NAME),
    JSON.stringify({ createdAt: now, files }, null, 2),
    'utf8',
  );
  fs.writeFileSync(path.join(reportDir, LOCK_FILE_NAME), `${now}\n`, 'utf8');
  console.log(`[ram-cpu-auditor] Session lock and baseline snapshot written (${dirty.size} pre-existing dirty file(s) recorded).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename && process.argv.includes('--write-baseline')) {
  writeBaselineAndLock(DEFAULT_REPO_ROOT);
}
