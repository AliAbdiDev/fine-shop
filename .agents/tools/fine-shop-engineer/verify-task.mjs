#!/usr/bin/env node
/**
 * Unified deterministic verification gate for fine-shop-engineer.
 * Combines check-fe-slice.mjs, diff-scoped secret/test-integrity checks,
 * objective anti-overengineering checks, breakpoints check, tsc, eslint, and vitest.
 * Writes signed verdict + fileSignatures to .agents/reports/dev/last-verify.json.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEV_REPORT_REL_DIR,
  LAST_VERIFY_FILE,
  getDirtyFileSignatures,
  isWatchedPath,
  writeJsonFile,
} from '../../hooks/dev-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

const HELP_TEXT = `Usage:
  node .agents/tools/fine-shop-engineer/verify-task.mjs [options]

Options:
  --full             Run breakpoints-check, tsc, eslint, and full vitest suite (default)
  --quick            Run diff checks, breakpoints-check, tsc, and matching vitest files only
  --files <paths...> Override target files for static/hygiene/overengineering checks
  --strict           Treat warnings as failures
  --no-write         Do not write .agents/reports/dev/last-verify.json
  --repo-root <dir>  Optional workspace root override (used by automated tests)
  -h, --help         Show this help message and exit 0
`;

const SECRET_PATTERNS = [
  { label: 'private key header', re: /-----BEGIN\s+(?:[A-Z]+\s+)?PRIVATE KEY-----/ },
  { label: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'GitHub token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  {
    label: 'hardcoded secret/token literal',
    re: /\b(?:api[_-]?key|client[_-]?secret|jwt[_-]?secret|private[_-]?key|access[_-]?token|password)\s*[:=]\s*['"`](?![\s'"`])(?!.*(?:example|dummy|placeholder|mock|test|sample|changeme|xxx))[A-Za-z0-9_\-./+=]{12,}['"`]/i,
  },
];

const TEST_WEAKENING_PATTERNS = [
  { label: 'skipped test (.skip)', re: /\b(?:describe|it|test)\.skip\s*\(/ },
  { label: 'focused test (.only)', re: /\b(?:describe|it|test)\.only\s*\(/ },
  { label: 'todo test placeholder (.todo)', re: /\b(?:it|test)\.todo\s*\(/ },
];

function parseArgs(argv) {
  const opts = {
    mode: 'full',
    files: [],
    strict: false,
    noWrite: false,
    repoRoot: DEFAULT_REPO_ROOT,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--full') opts.mode = 'full';
    else if (arg === '--quick') opts.mode = 'quick';
    else if (arg === '--strict') opts.strict = true;
    else if (arg === '--no-write') opts.noWrite = true;
    else if (arg === '--repo-root') opts.repoRoot = path.resolve(argv[++i] || DEFAULT_REPO_ROOT);
    else if (arg === '--files') {
      for (let j = i + 1; j < argv.length; j += 1) {
        if (argv[j].startsWith('--') || argv[j] === '-h') break;
        for (const piece of argv[j].split(',')) {
          const trimmed = piece.trim();
          if (trimmed) opts.files.push(trimmed);
        }
        i = j;
      }
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

function runProcess(cmd, args, cwd) {
  try {
    const stdout = execFileSync(cmd, args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 10 * 1024 * 1024,
    });
    return { ok: true, status: 0, stdout: stdout || '', stderr: '' };
  } catch (err) {
    return {
      ok: false,
      status: typeof err.status === 'number' ? err.status : 1,
      stdout: typeof err.stdout === 'string' ? err.stdout : '',
      stderr: typeof err.stderr === 'string' ? err.stderr : String(err.message || ''),
    };
  }
}

function getGitStatusEntries(repoRoot) {
  try {
    const raw = execFileSync('git', ['status', '--porcelain=v1', '-z', '-uall'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const entries = raw.split('\0');
    const items = [];
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      if (!entry || entry.length < 4) continue;
      const status = entry.slice(0, 2);
      const filePath = entry.slice(3).replace(/\\/g, '/');
      if (status[0] === 'R' || status[0] === 'C') i += 1;
      items.push({ status, path: filePath });
    }
    return items;
  } catch {
    return [];
  }
}

function getAddedLinesForFile(repoRoot, relPath, isUntracked) {
  const absPath = path.join(repoRoot, relPath);
  if (isUntracked) {
    if (!fs.existsSync(absPath)) return [];
    return fs.readFileSync(absPath, 'utf8').split(/\r?\n/).map((text, idx) => ({ line: idx + 1, text }));
  }

  const diffParts = [];
  for (const args of [['diff', '-U0', '--', relPath], ['diff', '--cached', '-U0', '--', relPath]]) {
    try {
      const out = execFileSync('git', args, {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      if (out) diffParts.push(out);
    } catch {
      // Ignore single diff failures cleanly.
    }
  }

  const added = [];
  for (const diff of diffParts) {
    let lineNum = 0;
    for (const rawLine of diff.split(/\r?\n/)) {
      const hunk = rawLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (hunk) {
        lineNum = Number.parseInt(hunk[1], 10);
        continue;
      }
      if (rawLine.startsWith('+++') || rawLine.startsWith('---')) continue;
      if (rawLine.startsWith('+')) {
        added.push({ line: lineNum, text: rawLine.slice(1) });
        lineNum += 1;
      }
    }
  }
  return added;
}

function extractRouteValues(repoRoot) {
  const miscPath = path.join(repoRoot, 'src', 'core', 'constants', 'misc.ts');
  if (!fs.existsSync(miscPath)) return [];
  const text = fs.readFileSync(miscPath, 'utf8');
  const match = text.match(/export const ROUTES\s*=\s*\{([\s\S]*?)\}\s*as const/);
  if (!match) return [];
  const values = [];
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/:\s*['"`](\/[^'"`]*)['"`]/);
    if (m && m[1] !== '/') values.push(m[1]);
  }
  return values;
}

function tokenizeStem(name) {
  return name
    .replace(/\.(tsx|ts|mjs|js)$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !['index', 'utils', 'types', 'hook', 'cart', 'shop', 'admin', 'product', 'products', 'item', 'list', 'view', 'page', 'section', 'modal', 'form', 'data'].includes(t));
}

function collectSharedAssetStems(repoRoot) {
  const roots = [
    path.join(repoRoot, 'src', 'core', 'components', 'custom'),
    path.join(repoRoot, 'src', 'core', 'hooks'),
    path.join(repoRoot, 'src', 'core', 'utils'),
  ];
  const assets = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx|ts)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
        const stem = path.basename(entry.name).replace(/\.(tsx|ts)$/, '');
        const tokens = tokenizeStem(stem);
        if (tokens.length > 0) {
          assets.push({
            relPath: path.relative(repoRoot, full).replace(/\\/g, '/'),
            stem,
            tokens,
          });
        }
      }
    }
  }

  for (const root of roots) walk(root);
  return assets;
}

function isTrivialWrapper(content) {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//') && !l.startsWith('/*') && !l.startsWith('*'));
  if (lines.length === 0 || lines.length > 15) return false;
  const joined = lines.join(' ');
  const isPureReexport = lines.every((l) => l.startsWith('export ') && l.includes(' from '));
  if (isPureReexport) return false; // Barrel index.ts re-exports are normal.
  return /return\s*<\s*[A-Z][A-Za-z0-9]*\s+\{\s*\.\.\.props\s*\}\s*\/?\s*>/.test(joined);
}

function runDiffAndDesignChecks(repoRoot, statusItems, explicitFiles) {
  const failures = [];
  const warnings = [];
  const overengineeringWarnings = [];
  const routeValues = extractRouteValues(repoRoot);
  const sharedAssets = collectSharedAssetStems(repoRoot);

  // Flag any staged/untracked .env* or deleted test files.
  for (const item of statusItems) {
    if (/(?:^|\/)\.env(?:\.[^/]+)?$/.test(item.path)) {
      failures.push(`[FAIL] ${item.path}: Environment file (.env*) detected in working tree status`);
    }
    if (item.status.includes('D') && /\.test\.(?:ts|tsx|mjs|js)$/.test(item.path)) {
      failures.push(`[FAIL] ${item.path}: Test file deleted — confirm explicitly with the user before deleting tests`);
    }
  }

  const targetFiles = explicitFiles.length > 0
    ? explicitFiles.map((f) => {
        const rel = path.isAbsolute(f) ? path.relative(repoRoot, f).replace(/\\/g, '/') : f.replace(/\\/g, '/');
        return { status: '??', path: rel, isNew: true };
      })
    : statusItems
        .filter((i) => !i.status.includes('D') && isWatchedPath(i.path))
        .map((i) => ({ status: i.status, path: i.path, isNew: i.status.includes('?') || i.status[0] === 'A' }));

  for (const item of targetFiles) {
    const absPath = path.isAbsolute(item.path) ? item.path : path.join(repoRoot, item.path);
    if (!fs.existsSync(absPath) || !/\.(ts|tsx|js|mjs|css)$/.test(item.path)) continue;

    const isTestFile = /\.test\.(?:ts|tsx|mjs|js)$/.test(item.path);
    const addedLines = explicitFiles.length > 0
      ? fs.readFileSync(absPath, 'utf8').split(/\r?\n/).map((text, idx) => ({ line: idx + 1, text }))
      : getAddedLinesForFile(repoRoot, item.path, item.isNew);

    // Secrets & test-weakening checks on added lines.
    for (const entry of addedLines) {
      for (const secretRule of SECRET_PATTERNS) {
        if (secretRule.re.test(entry.text)) {
          failures.push(`[FAIL] ${item.path}:${entry.line} (secret-scan) Possible ${secretRule.label}`);
        }
      }

      if (isTestFile) {
        for (const testRule of TEST_WEAKENING_PATTERNS) {
          if (testRule.re.test(entry.text)) {
            failures.push(`[FAIL] ${item.path}:${entry.line} (test-integrity) Added ${testRule.label}`);
          }
        }
      }

      // Hardcoded route reminder (skip constants/misc.ts, tests, and comments).
      if (
        !isTestFile &&
        /\.(ts|tsx)$/.test(item.path) &&
        !item.path.endsWith('constants/misc.ts') &&
        !/^\s*(?:\/\/|\/\*|\*)/.test(entry.text)
      ) {
        for (const routeVal of routeValues) {
          const escaped = routeVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const routeRe = new RegExp(`(?:href\\s*=\\s*\\{?\\s*|router\\.(?:push|replace)\\s*\\(\\s*)['"\`]${escaped}(?=['"\`/?#])`);
          if (routeRe.test(entry.text)) {
            warnings.push(`[WARN] ${item.path}:${entry.line} (routes-constant) Hardcoded route "${routeVal}"; prefer ROUTES constant from misc.ts`);
            break;
          }
        }
      }
    }

    // Objective anti-overengineering checks on newly created non-test files inside src/.
    if (item.isNew && !isTestFile && item.path.startsWith('src/') && /\.(ts|tsx)$/.test(item.path)) {
      const content = fs.readFileSync(absPath, 'utf8');
      const lineCount = content.split(/\r?\n/).length;

      if (lineCount > 250) {
        const msg = `[WARN] ${item.path}: New file has ${lineCount} lines (>250); verify cohesion or split cleanly per feature-architecture rules`;
        warnings.push(msg);
        overengineeringWarnings.push(msg);
      }

      if (isTrivialWrapper(content)) {
        const msg = `[WARN] ${item.path}: New file looks like a trivial prop-forwarding wrapper (<15 lines); keep inline unless reused in 2+ places`;
        warnings.push(msg);
        overengineeringWarnings.push(msg);
      }

      if (item.path.startsWith('src/core/features/')) {
        const baseName = path.basename(item.path).replace(/\.(tsx|ts)$/, '');
        const newTokens = tokenizeStem(baseName);
        if (newTokens.length > 0) {
          const match = sharedAssets.find((asset) => {
            const overlap = newTokens.filter((t) => asset.tokens.includes(t));
            const hasExactSubstring =
              asset.stem.toLowerCase().includes(newTokens[0]) &&
              newTokens.every((t) => asset.stem.toLowerCase().includes(t) || asset.tokens.includes(t));
            return overlap.length >= 2 || (newTokens.length === 1 && hasExactSubstring) || (newTokens[0].length >= 6 && asset.stem.toLowerCase().startsWith(newTokens[0]));
          });
          if (match) {
            const msg = `[WARN] ${item.path}: Name overlaps existing shared asset "${match.relPath}" — verify reuse before keeping a new file`;
            warnings.push(msg);
            overengineeringWarnings.push(msg);
          }
        }
      }
    }
  }

  return { failures, warnings, overengineeringWarnings };
}

function findMatchingTests(repoRoot, changedSrcFiles) {
  const matched = new Set();
  for (const rel of changedSrcFiles) {
    if (rel.endsWith('.test.ts') && fs.existsSync(path.join(repoRoot, rel))) {
      matched.add(rel);
      continue;
    }
    const base = path.basename(rel).replace(/\.(tsx|ts)$/, '');
    const candidate = path.join(path.dirname(rel), `${base}.test.ts`).replace(/\\/g, '/');
    if (fs.existsSync(path.join(repoRoot, candidate))) matched.add(candidate);
  }
  return Array.from(matched).sort();
}

function runNodeBin(repoRoot, relBin, args) {
  const absBin = path.join(repoRoot, relBin);
  if (!fs.existsSync(absBin)) {
    return { ok: false, status: 1, stdout: '', stderr: `Missing binary: ${relBin}` };
  }
  return runProcess(process.execPath, [absBin, ...args], repoRoot);
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    console.error('Run with --help for usage.');
    process.exit(1);
  }

  if (opts.help) {
    console.log(HELP_TEXT);
    process.exit(0);
  }

  const repoRoot = opts.repoRoot;
  const statusItems = getGitStatusEntries(repoRoot);
  const changedWatchedSigs = getDirtyFileSignatures(repoRoot, isWatchedPath);
  const changedSrcFiles = opts.files.length > 0
    ? opts.files
    : Object.keys(changedWatchedSigs).filter((p) => p.startsWith('src/') && /\.(ts|tsx|js|mjs|css)$/.test(p));

  const checks = [];
  const failures = [];
  const warnings = [];

  // 1. Existing check-fe-slice.mjs gate (reused directly, zero duplication).
  const sliceScript = path.join(DEFAULT_REPO_ROOT, '.agents', 'skills', 'spec-to-code-harness', 'scripts', 'check-fe-slice.mjs');
  if (changedSrcFiles.length > 0 && fs.existsSync(sliceScript)) {
    const absTargets = changedSrcFiles.map((f) => (path.isAbsolute(f) ? f : path.join(repoRoot, f)));
    const sliceRes = runProcess(process.execPath, [sliceScript, '--files', ...absTargets], repoRoot);
    checks.push({ name: 'check-fe-slice', status: sliceRes.ok ? 'PASS' : 'FAIL', files: changedSrcFiles.length });
    for (const line of `${sliceRes.stdout}\n${sliceRes.stderr}`.split(/\r?\n/)) {
      if (line.startsWith('[FAIL]')) failures.push(line);
      else if (line.startsWith('[WARN]')) warnings.push(line);
    }
  } else {
    checks.push({ name: 'check-fe-slice', status: 'SKIP', reason: 'no changed src/ files' });
  }

  // 2. Diff-scoped secret scan, test integrity, hardcoded routes, and objective anti-overengineering checks.
  const diffAudit = runDiffAndDesignChecks(repoRoot, statusItems, opts.files);
  checks.push({
    name: 'diff-hygiene-and-design',
    status: diffAudit.failures.length === 0 ? 'PASS' : 'FAIL',
    warnings: diffAudit.warnings.length,
    overengineeringWarnings: diffAudit.overengineeringWarnings.length,
  });
  failures.push(...diffAudit.failures);
  warnings.push(...diffAudit.warnings);

  // 3. Breakpoints sync check.
  const bpScript = path.join(repoRoot, 'scripts', 'sync-breakpoints.mjs');
  if (fs.existsSync(bpScript)) {
    const bpRes = runProcess(process.execPath, [bpScript, '--check'], repoRoot);
    checks.push({ name: 'breakpoints-check', status: bpRes.ok ? 'PASS' : 'FAIL' });
    if (!bpRes.ok) {
      failures.push(`[FAIL] breakpoints-check: ${(bpRes.stderr || bpRes.stdout).trim() || 'Breakpoints CSS out of sync'}`);
    }
  } else {
    checks.push({ name: 'breakpoints-check', status: 'SKIP', reason: 'script missing' });
  }

  // 4. TypeScript check (always runs unless --repo-root points to an isolated fixture without tsconfig).
  if (fs.existsSync(path.join(repoRoot, 'tsconfig.json')) && fs.existsSync(path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc'))) {
    const tscRes = runNodeBin(repoRoot, 'node_modules/typescript/bin/tsc', ['--noEmit']);
    checks.push({ name: 'tsc', status: tscRes.ok ? 'PASS' : 'FAIL' });
    if (!tscRes.ok) {
      const snippet = `${tscRes.stdout}\n${tscRes.stderr}`.trim().split(/\r?\n/).slice(0, 12).join(' | ');
      failures.push(`[FAIL] tsc: ${snippet}`);
    }
  } else {
    checks.push({ name: 'tsc', status: 'SKIP', reason: 'tsconfig or tsc missing' });
  }

  // 5. Full mode: ESLint + full Vitest suite. Quick mode: matching Vitest files only.
  if (opts.mode === 'full') {
    if (fs.existsSync(path.join(repoRoot, 'node_modules', 'eslint', 'bin', 'eslint.js'))) {
      const lintRes = runNodeBin(repoRoot, 'node_modules/eslint/bin/eslint.js', []);
      checks.push({ name: 'eslint', status: lintRes.ok ? 'PASS' : 'FAIL' });
      if (!lintRes.ok) {
        const snippet = `${lintRes.stdout}\n${lintRes.stderr}`.trim().split(/\r?\n/).filter((l) => l.includes('error') || l.includes('✖')).slice(0, 10).join(' | ');
        failures.push(`[FAIL] eslint: ${snippet || 'ESLint reported errors'}`);
      }
    } else {
      checks.push({ name: 'eslint', status: 'SKIP', reason: 'eslint missing' });
    }

    if (fs.existsSync(path.join(repoRoot, 'node_modules', 'vitest', 'vitest.mjs'))) {
      const testRes = runNodeBin(repoRoot, 'node_modules/vitest/vitest.mjs', ['run']);
      const summaryLine = `${testRes.stdout}\n${testRes.stderr}`.split(/\r?\n/).find((l) => /Tests\s+\d+/.test(l)) || '';
      checks.push({ name: 'vitest', status: testRes.ok ? 'PASS' : 'FAIL', summary: summaryLine.trim() });
      if (!testRes.ok) {
        failures.push(`[FAIL] vitest: ${summaryLine.trim() || 'Vitest reported failing tests'}`);
      }
    } else {
      checks.push({ name: 'vitest', status: 'SKIP', reason: 'vitest missing' });
    }
  } else {
    const matchingTests = findMatchingTests(repoRoot, changedSrcFiles);
    if (matchingTests.length > 0 && fs.existsSync(path.join(repoRoot, 'node_modules', 'vitest', 'vitest.mjs'))) {
      const testRes = runNodeBin(repoRoot, 'node_modules/vitest/vitest.mjs', ['run', ...matchingTests]);
      checks.push({ name: 'vitest-targeted', status: testRes.ok ? 'PASS' : 'FAIL', files: matchingTests });
      if (!testRes.ok) failures.push(`[FAIL] vitest-targeted: failing tests in ${matchingTests.join(', ')}`);
    } else {
      checks.push({ name: 'vitest-targeted', status: 'SKIP', reason: 'no matching test files' });
    }
  }

  const finalStatus = failures.length > 0 || (opts.strict && warnings.length > 0) ? 'FAIL' : 'PASS';
  const verdict = {
    status: finalStatus,
    mode: opts.mode,
    strict: opts.strict,
    generatedAt: new Date().toISOString(),
    checkedFiles: changedSrcFiles,
    fileSignatures: changedWatchedSigs,
    checks,
    counts: {
      failures: failures.length,
      warnings: warnings.length,
      overengineeringWarnings: diffAudit.overengineeringWarnings.length,
    },
    failures,
    warnings,
  };

  if (!opts.noWrite) {
    const reportPath = path.join(repoRoot, DEV_REPORT_REL_DIR, LAST_VERIFY_FILE);
    writeJsonFile(reportPath, verdict);
  }

  for (const w of warnings) console.warn(w);
  for (const f of failures) console.error(f);
  console.log(
    `[${finalStatus}] verify-task (${opts.mode}): ${checks.map((c) => `${c.name}=${c.status}`).join(', ')} | fail=${failures.length} warn=${warnings.length}`,
  );
  process.exit(finalStatus === 'PASS' ? 0 : 1);
}

main();
