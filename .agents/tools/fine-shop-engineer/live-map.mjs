#!/usr/bin/env node
/**
 * Zero-maintenance live project map generator for fine-shop.
 * Reads real filesystem, exports, routes, package.json, breakpoints, and spec/.
 * Never stores a hand-edited catalog file in Git.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

const HELP_TEXT = `Usage:
  node .agents/tools/fine-shop-engineer/live-map.mjs [options]

Options:
  --compact            Print a short structural snapshot (used by SessionStart)
  --slice <name>       Deep-inspect files, exports, and tests matching <name>
  --pattern <kind>     Find live pattern examples (api|query|action|store|contract|form|test|hook)
  --spec [slug]        List available docs under ./spec/ (optionally inside spec/<slug>/)
  --json               Emit JSON instead of formatted text
  -h, --help           Show this help message and exit 0
`;

function safeListEntries(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  try {
    return fs.readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

function walkFiles(dirPath, results = []) {
  for (const entry of safeListEntries(dirPath)) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, results);
    } else {
      results.push(full);
    }
  }
  return results;
}

function toPosixRel(repoRoot, absPath) {
  return path.relative(repoRoot, absPath).replace(/\\/g, '/');
}

function discoverRoutes(repoRoot) {
  const appDir = path.join(repoRoot, 'src', 'app');
  const routes = new Set();

  function walk(dir, segments) {
    for (const entry of safeListEntries(dir)) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('_')) continue;
        const nextSegments = entry.name.startsWith('(') && entry.name.endsWith(')')
          ? segments
          : [...segments, entry.name];
        walk(full, nextSegments);
      } else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) {
        routes.add(segments.length === 0 ? '/' : `/${segments.join('/')}`);
      }
    }
  }

  walk(appDir, []);
  return Array.from(routes).sort();
}

function extractRouteKeys(repoRoot) {
  const miscPath = path.join(repoRoot, 'src', 'core', 'constants', 'misc.ts');
  if (!fs.existsSync(miscPath)) return [];
  const text = fs.readFileSync(miscPath, 'utf8');
  const match = text.match(/export const ROUTES\s*=\s*\{([\s\S]*?)\}\s*as const/);
  if (!match) return [];
  const keys = [];
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*:\s*['"`]([^'"`]+)['"`]/);
    if (m) keys.push(`${m[1]}:${m[2]}`);
  }
  return keys;
}

function discoverServiceDomains(repoRoot) {
  const domainsDir = path.join(repoRoot, 'src', 'core', 'services', 'domains');
  const domains = {};
  for (const entry of safeListEntries(domainsDir)) {
    if (!entry.isDirectory()) continue;
    const files = safeListEntries(path.join(domainsDir, entry.name))
      .filter((f) => f.isFile())
      .map((f) => {
        const m = f.name.match(/-(api|queries|actions|keys|types)\.ts$/);
        return m ? m[1] : f.name;
      });
    domains[entry.name] = files;
  }
  return domains;
}

function discoverFeatureTree(repoRoot) {
  const featuresDir = path.join(repoRoot, 'src', 'core', 'features');
  const tree = {};
  for (const entry of safeListEntries(featuresDir)) {
    if (!entry.isDirectory()) continue;
    const subEntries = safeListEntries(path.join(featuresDir, entry.name));
    const dirs = subEntries.filter((e) => e.isDirectory()).map((e) => e.name);
    const files = subEntries.filter((e) => e.isFile()).map((e) => e.name);
    tree[entry.name] = dirs.length > 0 ? dirs : files;
  }
  return tree;
}

function extractExports(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const exports = [];
  const lines = content.split(/\r?\n/);
  const re = /^export\s+(?:default\s+)?(?:async\s+)?(function|const|let|class|type|interface|enum)\s+([A-Za-z0-9_]+)/;
  for (const line of lines) {
    const m = line.match(re);
    if (m) exports.push(`${m[1]} ${m[2]}`);
  }
  const hasUseClient = /^\s*['"]use client['"]/m.test(content);
  const hasUseServer = /^\s*['"]use server['"]/m.test(content);
  const hasPreserveKeys = content.includes('preserveTransformKeys');
  return {
    lineCount: lines.length,
    directive: hasUseClient ? 'client' : hasUseServer ? 'server' : 'shared',
    preserveTransformKeys: hasPreserveKeys,
    exports: exports.slice(0, 12),
  };
}

function extractErrorCodes(repoRoot, filterTerm) {
  const errPath = path.join(repoRoot, 'src', 'core', 'services', 'error-messages.ts');
  if (!fs.existsSync(errPath)) return [];
  const text = fs.readFileSync(errPath, 'utf8');
  const codes = [];
  const re = /^\s*([A-Z][A-Z0-9_]{2,})\s*:/gm;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (!filterTerm || m[1].toLowerCase().includes(filterTerm.toLowerCase())) {
      codes.push(m[1]);
    }
  }
  return codes;
}

export function buildLiveSnapshot(repoRoot = DEFAULT_REPO_ROOT) {
  const pkgPath = path.join(repoRoot, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {};
  const deps = pkg.dependencies || {};
  const devDeps = pkg.devDependencies || {};
  const keyDepNames = [
    'next', 'react', 'zod', 'zustand', 'nuqs', 'axios',
    '@tanstack/react-query', '@tanstack/react-table', '@base-ui/react',
    'react-hook-form', '@sindresorhus/is', 'lucide-react', 'vitest', 'msw',
  ];
  const keyDeps = {};
  for (const name of keyDepNames) {
    const v = deps[name] || devDeps[name];
    if (v) keyDeps[name] = v;
  }

  const bpPath = path.join(repoRoot, 'src', 'core', 'constants', 'breakpoints.json');
  const breakpoints = fs.existsSync(bpPath) ? JSON.parse(fs.readFileSync(bpPath, 'utf8')) : null;

  const customDir = path.join(repoRoot, 'src', 'core', 'components', 'custom');
  const uiDir = path.join(repoRoot, 'src', 'core', 'components', 'ui');
  const hooksDir = path.join(repoRoot, 'src', 'core', 'hooks');
  const utilsDir = path.join(repoRoot, 'src', 'core', 'utils');
  const statesDir = path.join(repoRoot, 'src', 'core', 'states');
  const contractsDir = path.join(repoRoot, 'src', 'core', 'contracts');
  const mocksDir = path.join(repoRoot, 'src', 'core', 'mocks', 'configs');
  const skillsDir = path.join(repoRoot, '.agents', 'skills');

  const specDir = path.join(repoRoot, 'spec');
  const specEntries = safeListEntries(specDir)
    .filter((e) => e.name.toLowerCase() !== 'readme.md')
    .map((e) => (e.isDirectory() ? `${e.name}/` : e.name));

  return {
    generatedAt: new Date().toISOString(),
    appRoutes: discoverRoutes(repoRoot),
    routeConstants: extractRouteKeys(repoRoot),
    uiPrimitives: safeListEntries(uiDir)
      .filter((e) => e.isFile())
      .map((e) => e.name.replace(/\.(tsx|ts)$/, '')),
    customComponents: safeListEntries(customDir).map((e) =>
      e.isDirectory() ? `${e.name}/` : e.name.replace(/\.(tsx|ts)$/, ''),
    ),
    hooks: safeListEntries(hooksDir)
      .filter((e) => e.isFile())
      .map((e) => e.name.replace(/\.(tsx|ts)$/, '')),
    utils: walkFiles(utilsDir).map((f) =>
      toPosixRel(repoRoot, f).replace(/^src\/core\/utils\//, '').replace(/\.(tsx|ts)$/, ''),
    ),
    states: safeListEntries(statesDir)
      .filter((e) => e.isFile() && !e.name.endsWith('.test.ts'))
      .map((e) => e.name.replace(/\.(tsx|ts)$/, '')),
    contracts: safeListEntries(contractsDir)
      .filter((e) => e.isDirectory())
      .map((e) => e.name),
    serviceDomains: discoverServiceDomains(repoRoot),
    features: discoverFeatureTree(repoRoot),
    mockHandlers: safeListEntries(mocksDir)
      .filter((e) => e.isFile() && /handler/i.test(e.name))
      .map((e) => e.name),
    libModules: safeListEntries(path.join(repoRoot, 'src', 'lib'))
      .filter((e) => e.isDirectory())
      .map((e) => e.name),
    breakpoints: breakpoints
      ? {
          defaultMobile: breakpoints.defaultMobile,
          keys: Object.keys(breakpoints.breakpoints || breakpoints.values || breakpoints),
        }
      : null,
    keyDeps,
    scripts: Object.keys(pkg.scripts || {}),
    skills: safeListEntries(skillsDir)
      .filter((e) => e.isDirectory())
      .map((e) => e.name),
    specDrop: specEntries,
  };
}

export function formatCompactLiveMap(snapshot) {
  const domainsStr = Object.entries(snapshot.serviceDomains)
    .map(([k, v]) => `${k}[${v.join(',')}]`)
    .join(' ');
  const featuresStr = Object.entries(snapshot.features)
    .map(([k, v]) => `${k}(${v.join(',')})`)
    .join(' | ');
  const depsStr = Object.entries(snapshot.keyDeps)
    .map(([k, v]) => `${k}@${v}`)
    .join(', ');
  const bpKeys = snapshot.breakpoints
    ? `defaultMobile=${snapshot.breakpoints.defaultMobile} | keys=${snapshot.breakpoints.keys.join(',')}`
    : 'none';

  return [
    `LIVE PROJECT MAP (generated from disk at ${snapshot.generatedAt})`,
    `App routes (${snapshot.appRoutes.length}): ${snapshot.appRoutes.join(', ')}`,
    `ROUTES keys: ${snapshot.routeConstants.join(', ')}`,
    `UI primitives (${snapshot.uiPrimitives.length}): ${snapshot.uiPrimitives.join(', ')}`,
    `Custom widgets (${snapshot.customComponents.length}): ${snapshot.customComponents.join(', ')}`,
    `Hooks: ${snapshot.hooks.join(', ')}`,
    `Utils: ${snapshot.utils.join(', ')}`,
    `States: ${snapshot.states.join(', ')} | Lib: ${snapshot.libModules.join(', ')}`,
    `Contracts: ${snapshot.contracts.join(', ')}`,
    `Service domains: ${domainsStr}`,
    `Features: ${featuresStr}`,
    `Mock handlers: ${snapshot.mockHandlers.join(', ')}`,
    `Breakpoints: ${bpKeys}`,
    `Key deps: ${depsStr}`,
    `Scripts: ${snapshot.scripts.join(', ')}`,
    `Skills: ${snapshot.skills.join(', ')}`,
    `spec/ contents: ${snapshot.specDrop.length > 0 ? snapshot.specDrop.join(', ') : '(empty)'}`,
  ].join('\n');
}

function inspectSlice(repoRoot, rawName) {
  const term = rawName.toLowerCase().trim();
  const srcDir = path.join(repoRoot, 'src');
  const matches = walkFiles(srcDir)
    .filter((abs) => {
      const rel = toPosixRel(repoRoot, abs).toLowerCase();
      return rel.includes(term) && /\.(ts|tsx)$/.test(rel);
    })
    .sort()
    .slice(0, 60);

  const items = matches.map((abs) => ({
    path: toPosixRel(repoRoot, abs),
    ...extractExports(abs),
  }));

  const errorCodes = extractErrorCodes(repoRoot, term);
  const specDir = path.join(repoRoot, 'spec');
  const specMatches = walkFiles(specDir)
    .filter((abs) => toPosixRel(repoRoot, abs).toLowerCase().includes(term))
    .map((abs) => toPosixRel(repoRoot, abs));

  return { slice: rawName, fileCount: items.length, files: items, errorCodes, specMatches };
}

function findPatternExamples(repoRoot, kind) {
  const srcDir = path.join(repoRoot, 'src');
  const all = walkFiles(srcDir).map((abs) => toPosixRel(repoRoot, abs));
  const matchers = {
    api: (r) => /^src\/core\/services\/domains\/[^/]+\/[^/]+-api\.ts$/.test(r),
    query: (r) => /^src\/core\/services\/domains\/[^/]+\/[^/]+-queries\.ts$/.test(r),
    action: (r) => /^src\/core\/services\/domains\/[^/]+\/[^/]+-actions\.ts$/.test(r),
    store: (r) => /^src\/core\/states\/[^/]+\.tsx?$/.test(r) || /store\.ts$/i.test(r),
    contract: (r) => /^src\/core\/contracts\/[^/]+\/(types|schema|mappers)\.ts$/.test(r),
    form: (r) => /Form\.tsx$/.test(r) || /SmartForm/.test(r),
    test: (r) => /\.test\.ts$/.test(r),
    hook: (r) => /^src\/core\/hooks\/use[^/]+\.ts$/.test(r),
  };

  const fn = matchers[kind];
  if (!fn) {
    throw new Error(`Unknown pattern kind "${kind}". Valid: ${Object.keys(matchers).join(', ')}`);
  }

  return {
    pattern: kind,
    examples: all.filter(fn).sort().slice(0, 12),
  };
}

function inspectSpecDir(repoRoot, slug) {
  const baseDir = slug
    ? path.join(repoRoot, 'spec', slug)
    : path.join(repoRoot, 'spec');
  if (!fs.existsSync(baseDir)) {
    return { base: toPosixRel(repoRoot, baseDir), exists: false, files: [] };
  }
  const files = walkFiles(baseDir)
    .filter((f) => path.basename(f).toLowerCase() !== 'readme.md')
    .map((f) => ({
      path: toPosixRel(repoRoot, f),
      sizeBytes: fs.statSync(f).size,
    }));
  return { base: toPosixRel(repoRoot, baseDir), exists: true, files };
}

function parseArgs(argv) {
  const opts = { compact: false, json: false, slice: null, pattern: null, spec: false, specSlug: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '-h' || token === '--help') opts.help = true;
    else if (token === '--compact') opts.compact = true;
    else if (token === '--json') opts.json = true;
    else if (token === '--slice') opts.slice = argv[++i] ?? null;
    else if (token.startsWith('--slice=')) opts.slice = token.slice('--slice='.length);
    else if (token === '--pattern') opts.pattern = argv[++i] ?? null;
    else if (token.startsWith('--pattern=')) opts.pattern = token.slice('--pattern='.length);
    else if (token === '--spec') {
      opts.spec = true;
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        opts.specSlug = next;
        i += 1;
      }
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return opts;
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

  if (opts.spec) {
    const result = inspectSpecDir(DEFAULT_REPO_ROOT, opts.specSlug);
    if (opts.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`SPEC DIRECTORY: ${result.base} (exists=${result.exists})`);
      if (result.files.length === 0) console.log('(no spec files found)');
      for (const f of result.files) console.log(`- ${f.path} (${f.sizeBytes} bytes)`);
    }
    return;
  }

  if (opts.slice) {
    const result = inspectSlice(DEFAULT_REPO_ROOT, opts.slice);
    if (opts.json) console.log(JSON.stringify(result, null, 2));
    else {
      console.log(`SLICE INSPECTION: "${result.slice}" (${result.fileCount} file(s))`);
      for (const f of result.files) {
        const flags = [f.directive];
        if (f.preserveTransformKeys) flags.push('preserveTransformKeys');
        console.log(`- ${f.path} (${f.lineCount}L, ${flags.join(',')}) -> ${f.exports.join(', ') || '(no named exports)'}`);
      }
      if (result.errorCodes.length > 0) console.log(`Matching error codes: ${result.errorCodes.join(', ')}`);
      if (result.specMatches.length > 0) console.log(`Matching spec/ files: ${result.specMatches.join(', ')}`);
    }
    return;
  }

  if (opts.pattern) {
    try {
      const result = findPatternExamples(DEFAULT_REPO_ROOT, opts.pattern);
      if (opts.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(`LIVE PATTERN EXAMPLES (${result.pattern}):`);
        for (const ex of result.examples) console.log(`- ${ex}`);
      }
    } catch (err) {
      console.error(`[FAIL] ${err.message}`);
      process.exit(1);
    }
    return;
  }

  const snapshot = buildLiveSnapshot(DEFAULT_REPO_ROOT);
  if (opts.json) console.log(JSON.stringify(snapshot, null, 2));
  else console.log(formatCompactLiveMap(snapshot));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
