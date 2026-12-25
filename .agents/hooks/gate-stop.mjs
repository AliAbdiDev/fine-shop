#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..', '..');

const MAX_REPORT_AGE_MS = 15 * 60 * 1000;
const REQUIRED_SECTIONS = [
  'Run Metadata',
  'Telemetry Table',
  'Verified Root Causes',
  'Proposed Patches',
];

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

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function checkSha256(report) {
  if (!report || typeof report.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(report.sha256)) {
    return false;
  }

  const metricsPayload = {
    routes: report.routes,
    warmup: report.loadStats ? report.loadStats.warmup : null,
    wave1: report.loadStats ? report.loadStats.wave1 : null,
    wave2: report.loadStats ? report.loadStats.wave2 : null,
    metrics: report.metrics,
    deltas: report.deltas,
  };

  const expected = crypto
    .createHash('sha256')
    .update(JSON.stringify(metricsPayload))
    .digest('hex');

  return report.sha256.toLowerCase() === expected.toLowerCase();
}

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  if (!isAuditActive(payload, repoRoot)) {
    emit({ decision: 'allow' });
    return;
  }

  // Allow user-initiated cancellation to exit cleanly without looping.
  if (payload.terminationReason === 'USER_CANCELED') {
    emit({ decision: 'allow' });
    return;
  }

  const reportDir = path.join(repoRoot, '.agents', 'reports', 'ram-cpu');
  const perfReportPath = path.join(reportDir, 'perf-report.json');
  const latestReportPath = path.join(reportDir, 'latest-report.md');
  const lockPath = path.join(reportDir, '.audit-active');

  const failures = [];
  let report = null;

  // Gate 1: perf-report.json exists, valid sha256, generated within last 15 minutes.
  if (!fs.existsSync(perfReportPath)) {
    failures.push('Gate 1 failed: .agents/reports/ram-cpu/perf-report.json does not exist.');
  } else {
    try {
      report = JSON.parse(fs.readFileSync(perfReportPath, 'utf8'));
      const generatedMs = Date.parse(report.generatedAt || '');
      if (Number.isNaN(generatedMs) || Date.now() - generatedMs > MAX_REPORT_AGE_MS) {
        failures.push('Gate 1 failed: perf-report.json is older than 15 minutes or has an invalid generatedAt timestamp.');
      }
      if (!checkSha256(report)) {
        failures.push('Gate 1 failed: perf-report.json sha256 integrity hash is missing or does not match the metrics payload.');
      }
    } catch (err) {
      failures.push(`Gate 1 failed: Could not parse perf-report.json (${err.message}).`);
    }
  }

  // Gate 2: latest-report.md exists and contains all required sections.
  let markdownContent = '';
  if (!fs.existsSync(latestReportPath)) {
    failures.push('Gate 2 failed: .agents/reports/ram-cpu/latest-report.md does not exist.');
  } else {
    markdownContent = fs.readFileSync(latestReportPath, 'utf8');
    const missingSections = REQUIRED_SECTIONS.filter(
      (section) => !markdownContent.includes(section),
    );
    if (missingSections.length > 0) {
      failures.push(
        `Gate 2 failed: latest-report.md is missing required section(s): ${missingSections.join(', ')}.`,
      );
    }
  }

  // Gate 3: runId and key numeric deltas in latest-report.md match perf-report.json verbatim.
  if (report && markdownContent) {
    if (!report.runId || !markdownContent.includes(String(report.runId))) {
      failures.push(
        `Gate 3 failed: latest-report.md does not contain the exact runId (${report.runId || 'missing'}) from perf-report.json.`,
      );
    }

    const deltas = report.deltas || {};
    const requiredDeltaKeys = [
      'wave1ToWave2HeapMB',
      'wave1ToWave2ArrayBuffersMB',
      'idleCpuDeltaMs',
    ];
    for (const key of requiredDeltaKeys) {
      const value = deltas[key];
      if (typeof value !== 'number') {
        failures.push(`Gate 3 failed: perf-report.json is missing numeric delta ${key}.`);
        continue;
      }
      const valueStr = String(value);
      const exactRegex = new RegExp(`(?<![\\d.])${escapeRegExp(valueStr)}(?![\\d.])`);
      if (!exactRegex.test(markdownContent)) {
        failures.push(
          `Gate 3 failed: latest-report.md does not include exact verbatim value ${valueStr} for ${key}.`,
        );
      }
    }
  }

  // Gate 4: git diff --name-only shows zero modified files outside .agents/.
  try {
    const diffOutput = execFileSync('git', ['diff', '--name-only'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const outsideFiles = diffOutput
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/\\/g, '/'))
      .filter((line) => line.length > 0 && !line.startsWith('.agents/'));

    if (outsideFiles.length > 0) {
      failures.push(
        `Gate 4 failed: git diff --name-only reports modified file(s) outside .agents/: ${outsideFiles.slice(0, 10).join(', ')}.`,
      );
    }
  } catch (err) {
    failures.push(`Gate 4 failed: Could not run git diff --name-only (${err.message}).`);
  }

  if (failures.length > 0) {
    emit({
      decision: 'continue',
      reason:
        `Stop blocked by RAM/CPU auditor contract gates. Fix the following before finishing:\n- ${failures.join('\n- ')}`,
    });
    return;
  }

  // Remove the session lock only after all 4 contract gates pass.
  if (fs.existsSync(lockPath)) {
    try {
      fs.unlinkSync(lockPath);
    } catch {
      // Ignore cleanup errors if the lock file was already removed.
    }
  }

  emit({ decision: 'allow' });
}

main();
