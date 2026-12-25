#!/usr/bin/env node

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

function isAllowedReportMarkdownPath(targetPath, repoRoot) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) return false;
  const resolvedTarget = path.resolve(repoRoot, targetPath);
  const allowedDir = path.resolve(repoRoot, '.agents', 'reports', 'ram-cpu');
  const relative = path.relative(allowedDir, resolvedTarget);

  // Must stay strictly inside .agents/reports/ram-cpu/ without parent traversal.
  if (
    !relative ||
    relative.startsWith('..') ||
    path.isAbsolute(relative)
  ) {
    return false;
  }

  return relative.toLowerCase().endsWith('.md');
}

function validateCommand(commandLine) {
  if (typeof commandLine !== 'string' || !commandLine.trim()) {
    return { allowed: false, reason: 'Empty command line is not allowed during RAM/CPU audit.' };
  }

  const trimmed = commandLine.trim();

  // Reject redirections, chaining, destructive operators, and inline mutators.
  const forbiddenPatterns = [
    { re: />>?|2>&1|1>&2/, label: 'shell redirection (> or >>)' },
    { re: /;/, label: 'command chaining (;)' },
    { re: /&&\s*rm\b/i, label: 'chained destructive rm command' },
    { re: /&&/, label: 'command chaining (&&)' },
    { re: /\|\|/, label: 'command chaining (||)' },
    { re: /\|\s*tee\b/i, label: 'pipe to tee' },
    { re: /\bsed\s+-i\b/i, label: 'in-place sed edit (-i)' },
    { re: /\b(npm|pnpm|yarn)\s+(install|i|add|remove|uninstall|update)\b/i, label: 'package mutation command' },
    { re: /\b(rm|del|rmdir|Remove-Item|Move-Item|Copy-Item|Set-Content|Add-Content|Out-File|New-Item)\b/i, label: 'filesystem mutation command' },
    { re: /\bnode\s+(-e|--eval)\b/i, label: 'inline node script execution' },
    { re: /\b(python|python3)\s+-c\b/i, label: 'inline python script execution' },
  ];

  for (const rule of forbiddenPatterns) {
    if (rule.re.test(trimmed)) {
      return {
        allowed: false,
        reason: `Blocked forbidden pattern (${rule.label}) during read-only RAM/CPU audit.`,
      };
    }
  }

  // Exact allowlist for deterministic audit execution and read-only inspection.
  const allowedPatterns = [
    /^node\s+(\.\/)?\.agents[/\\]tools[/\\]ram-cpu-auditor[/\\]run-audit\.mjs(\s+[-\w=.,/:\\]+)*$/,
    /^git\s+status(\s+[-\w=.,/:\\]+)*$/,
    /^git\s+diff(\s+[-\w=.,/:\\]+)*$/,
    /^ls(\s+[-\w=.,/:\\*]+)*$/,
    /^dir(\s+[-\w=.,/:\\*]+)*$/,
    /^rg(\s+("[^"]*"|'[^']*'|[-\w=.,/:\\*]+))*$/,
    /^findstr(\s+("[^"]*"|'[^']*'|[-\w=.,/:\\*]+))*$/,
  ];

  if (allowedPatterns.some((re) => re.test(trimmed))) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason:
      'Command is not in the RAM/CPU auditor allowlist. Allowed: `node .agents/tools/ram-cpu-auditor/run-audit.mjs` and read-only inspection commands (`git status`, `git diff`, `ls`, `dir`, `rg`, `findstr`).',
  };
}

function main() {
  const payload = readStdinJson();
  const repoRoot = getRepoRoot(payload);

  // Do not interfere with normal workspace coding when no audit session is active.
  if (!isAuditActive(payload, repoRoot)) {
    emit({ decision: 'allow' });
    return;
  }

  const toolCall = payload.toolCall || {};
  const toolName = String(toolCall.name || '').toLowerCase();
  const args = toolCall.args || {};

  if (toolName === 'edit_file') {
    emit({
      decision: 'deny',
      reason:
        'RAM/CPU auditor is strictly read-only. edit_file is unconditionally blocked during an audit session.',
    });
    return;
  }

  if (toolName === 'write_file') {
    const targetPath = args.Path || args.path || '';
    if (!isAllowedReportMarkdownPath(targetPath, repoRoot)) {
      emit({
        decision: 'deny',
        reason: `RAM/CPU auditor may only write Markdown reports inside .agents/reports/ram-cpu/*.md. Blocked path: ${targetPath}`,
      });
      return;
    }
    emit({ decision: 'allow' });
    return;
  }

  if (toolName === 'run_command') {
    const commandLine = args.CommandLine || args.commandLine || '';
    const check = validateCommand(commandLine);
    if (!check.allowed) {
      emit({
        decision: 'deny',
        reason: check.reason,
      });
      return;
    }
    emit({ decision: 'allow' });
    return;
  }

  emit({ decision: 'allow' });
}

main();
