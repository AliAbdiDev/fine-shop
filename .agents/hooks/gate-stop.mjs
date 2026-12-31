#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BASELINE_FILE_NAME,
  LOCK_FILE_NAME,
  emit,
  getAuditWorkspaceViolations,
  getRepoRoot,
  getReportDir,
  isAuditActive,
  readStdinJson,
} from './audit-utils.mjs';

const MAX_REPORT_AGE_MS = 15 * 60 * 1000;
const REQUIRED_SECTIONS = [
  'Run Metadata',
  'Telemetry Table',
  'Verified Root Causes',
  'Proposed Patches',
];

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

  // Allow user-initiated cancellation or already-continued stop retries to exit without looping.
  if (payload.terminationReason === 'USER_CANCELED' || payload.continuationActive === true) {
    emit({ decision: 'allow' });
    return;
  }

  const reportDir = getReportDir(repoRoot);
  const perfReportPath = path.join(reportDir, 'perf-report.json');
  const latestReportPath = path.join(reportDir, 'latest-report.md');
  const lockPath = path.join(reportDir, LOCK_FILE_NAME);
  const baselinePath = path.join(reportDir, BASELINE_FILE_NAME);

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

  // Gate 4: Zero new/changed files (staged, unstaged, or untracked) outside .agents/reports/ram-cpu/.
  try {
    const violations = getAuditWorkspaceViolations(repoRoot);
    if (violations.length > 0) {
      failures.push(
        `Gate 4 failed: Detected workspace change(s) outside .agents/reports/ram-cpu/: ${violations.slice(0, 10).join(', ')}.`,
      );
    }
  } catch (err) {
    failures.push(`Gate 4 failed: Could not inspect git status (${err.message}).`);
  }

  if (failures.length > 0) {
    emit({
      decision: 'continue',
      reason:
        `Stop blocked by RAM/CPU auditor contract gates. Fix the following before finishing:\n- ${failures.join('\n- ')}`,
    });
    return;
  }

  // Remove the session lock and baseline snapshot only after all 4 contract gates pass.
  for (const cleanupPath of [lockPath, baselinePath]) {
    if (fs.existsSync(cleanupPath)) {
      try {
        fs.unlinkSync(cleanupPath);
      } catch {
        // Ignore cleanup errors if the file was already removed.
      }
    }
  }

  emit({ decision: 'allow' });
}

main();
