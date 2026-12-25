#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..', '..');

function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function getRepoRoot(payload) {
  if (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) {
    return path.resolve(payload.workspacePaths[0]);
  }
  if (typeof payload.cwd === 'string' && payload.cwd.trim()) {
    return path.resolve(payload.cwd);
  }
  return DEFAULT_REPO_ROOT;
}

function isAuditActive(payload, repoRoot) {
  if (payload.agentName === 'nextjs-ram-cpu-auditor') return true;
  if (process.env.AGY_AGENT === 'nextjs-ram-cpu-auditor') return true;
  const lockPath = path.join(repoRoot, '.agents', 'reports', 'ram-cpu', '.audit-active');
  return fs.existsSync(lockPath);
}

function emit(result) {
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  if (!isAuditActive(payload, repoRoot)) {
    emit({});
    return;
  }

  let statusOutput = '';
  try {
    statusOutput = execFileSync('git', ['status', '--porcelain'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    emit({});
    return;
  }

  const violatingLines = statusOutput
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0)
    .filter((line) => {
      const normalized = line.slice(3).replace(/\\/g, '/').trim();
      return !normalized.startsWith('.agents/reports/ram-cpu/');
    });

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
