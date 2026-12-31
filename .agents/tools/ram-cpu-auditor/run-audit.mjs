#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

const PRELOAD_PATH = path.join(__dirname, 'probe-preload.cjs');
const ROUTES_CONFIG_PATH = path.join(__dirname, 'routes.config.json');
const REPORT_DIR = path.join(REPO_ROOT, '.agents', 'reports', 'ram-cpu');
const PROFILES_DIR = path.join(REPORT_DIR, 'profiles');
const PERF_REPORT_PATH = path.join(REPORT_DIR, 'perf-report.json');
const PROFILE_SUMMARY_PATH = path.join(REPORT_DIR, 'profile-summary.json');

const APP_HOST = '127.0.0.1';
const PROBE_HOST = '127.0.0.1';
const APP_PORT = Number.parseInt(process.env.AUDIT_APP_PORT || '3099', 10);
const PROBE_PORT = Number.parseInt(process.env.PERF_PROBE_PORT || '49999', 10);
const PROFILE_APP_PORT = APP_PORT + 1;
const PROFILE_PROBE_PORT = PROBE_PORT + 1;

const THRESHOLDS = {
  heapDeltaMB: 15,
  arrayBuffersDeltaMB: 15,
  rssDeltaMB: 30,
  idleCpuDeltaMs: 80,
  p95LatencyMs: 1500,
  maxError5xxCount: 0,
};

const WAVE_DURATION_MS = 20_000;
const WAVE_CONCURRENCY = 10;
const WARMUP_REQUESTS = 50;
const WAVE1_SETTLE_MS = 3_000;
const WAVE2_COOLDOWN_MS = 5_000;
const IDLE_CHECK_MS = 4_000;
const PROFILE_DURATION_MS = 10_000;
const SERVER_READY_TIMEOUT_MS = 30_000;

function roundTwo(value) {
  return Math.round(value * 100) / 100;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function runGit(args) {
  try {
    return execFileSync('git', args, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function getWorkingTreeCleanBefore() {
  const status = runGit(['status', '--porcelain']);
  if (!status) return true;
  const meaningfulLines = status
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.includes('.agents/reports/ram-cpu/'));
  return meaningfulLines.length === 0;
}

function getNextBinPath() {
  const localBin = path.join(
    REPO_ROOT,
    'node_modules',
    'next',
    'dist',
    'bin',
    'next',
  );
  if (fs.existsSync(localBin)) {
    return localBin;
  }
  return null;
}

function discoverRoutes() {
  if (fs.existsSync(ROUTES_CONFIG_PATH)) {
    try {
      const raw = JSON.parse(fs.readFileSync(ROUTES_CONFIG_PATH, 'utf8'));
      const staticRoutes = Array.isArray(raw.staticRoutes)
        ? raw.staticRoutes.filter((r) => typeof r === 'string' && r.startsWith('/'))
        : [];
      const dynamicRoutes = Array.isArray(raw.dynamicRoutes)
        ? raw.dynamicRoutes.filter((r) => typeof r === 'string' && r.startsWith('/'))
        : [];
      if (staticRoutes.length > 0 || dynamicRoutes.length > 0) {
        return {
          source: 'routes.config.json',
          staticRoutes: staticRoutes.length > 0 ? staticRoutes : ['/'],
          dynamicRoutes: dynamicRoutes.length > 0 ? dynamicRoutes : ['/'],
        };
      }
    } catch {
      // Fall back to automatic discovery if config is unreadable.
    }
  }

  const appRoots = [
    path.join(REPO_ROOT, 'src', 'app'),
    path.join(REPO_ROOT, 'app'),
  ];
  const pagesRoots = [
    path.join(REPO_ROOT, 'src', 'pages'),
    path.join(REPO_ROOT, 'pages'),
  ];

  const discovered = new Set();

  function walkAppDir(dir, segments) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('_') || entry.name === 'api') continue;
        // Skip Next.js route groups like (shop) when building URL paths.
        const nextSegments = entry.name.startsWith('(') && entry.name.endsWith(')')
          ? segments
          : [...segments, entry.name];
        walkAppDir(fullPath, nextSegments);
      } else if (/^page\.(tsx|ts|jsx|js|mdx)$/.test(entry.name)) {
        const hasDynamicSegment = segments.some((s) => s.includes('['));
        if (hasDynamicSegment) continue;
        const routePath = segments.length === 0 ? '/' : `/${segments.join('/')}`;
        discovered.add(routePath);
      }
    }
  }

  function walkPagesDir(dir, segments) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'api' || entry.name.startsWith('_')) continue;
        walkPagesDir(fullPath, [...segments, entry.name]);
      } else if (/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
        const base = entry.name.replace(/\.(tsx|ts|jsx|js)$/, '');
        if (base.startsWith('_') || base.includes('[')) continue;
        const nextSegments = base === 'index' ? segments : [...segments, base];
        if (nextSegments.some((s) => s.includes('['))) continue;
        const routePath = nextSegments.length === 0 ? '/' : `/${nextSegments.join('/')}`;
        discovered.add(routePath);
      }
    }
  }

  for (const root of appRoots) {
    if (fs.existsSync(root)) {
      walkAppDir(root, []);
      break;
    }
  }
  if (discovered.size === 0) {
    for (const root of pagesRoots) {
      if (fs.existsSync(root)) {
        walkPagesDir(root, []);
        break;
      }
    }
  }

  const allRoutes = Array.from(discovered).sort();
  if (allRoutes.length === 0) {
    allRoutes.push('/');
  }

  const preferredStatic = allRoutes.filter((r) => !/\/(admin|profile|signin|verify)/.test(r));
  const staticRoutes = (preferredStatic.length > 0 ? preferredStatic : allRoutes).slice(0, 6);
  const dynamicRoutes = staticRoutes.filter((r) => r === '/' || /shop|search|products|catalog|blog/.test(r));

  return {
    source: 'auto-discovery',
    staticRoutes,
    dynamicRoutes: dynamicRoutes.length > 0 ? dynamicRoutes : staticRoutes.slice(0, 2),
  };
}

function httpGet(urlString, timeoutMs = 15_000) {
  return new Promise((resolve) => {
    const startNs = process.hrtime.bigint();
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const req = http.get(
      urlString,
      {
        headers: {
          'User-Agent': 'nextjs-ram-cpu-auditor/1.0',
          Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
          Connection: 'keep-alive',
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const latencyMs = Number(process.hrtime.bigint() - startNs) / 1e6;
          finish({
            ok: true,
            statusCode: res.statusCode || 0,
            latencyMs,
            body: Buffer.concat(chunks).toString('utf8'),
            error: null,
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timeout after ${timeoutMs}ms`));
    });

    req.on('error', (err) => {
      const latencyMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      finish({
        ok: false,
        statusCode: 0,
        latencyMs,
        body: '',
        error: err.message,
      });
    });
  });
}

async function fetchMetrics(probePort) {
  const url = `http://${PROBE_HOST}:${probePort}/metrics`;
  const res = await httpGet(url, 15_000);
  if (!res.ok || res.statusCode !== 200) {
    throw new Error(
      `Failed to fetch telemetry from ${url}: status=${res.statusCode} error=${res.error || 'none'}`,
    );
  }
  return JSON.parse(res.body);
}

async function waitForServerReady(appPort, probePort, childState) {
  const deadline = Date.now() + SERVER_READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (childState.exited) {
      throw new Error(
        `Next.js server exited prematurely with code ${childState.exitCode} (signal: ${childState.signal || 'none'}).`,
      );
    }

    const probeHealth = await httpGet(`http://${PROBE_HOST}:${probePort}/health`, 2_000);
    const appHealth = await httpGet(`http://${APP_HOST}:${appPort}/`, 3_000);
    if (probeHealth.ok && probeHealth.statusCode === 200 && appHealth.ok && appHealth.statusCode > 0) {
      return;
    }

    await sleep(400);
  }
  throw new Error(
    `Timed out waiting for Next.js server (${APP_HOST}:${appPort}) and probe (${PROBE_HOST}:${probePort}).`,
  );
}

function buildNodeOptions(preloadPath, extraFlags = []) {
  const normalizedPreload = preloadPath.replace(/\\/g, '/');
  const requireArg = normalizedPreload.includes(' ')
    ? `--require "${normalizedPreload}"`
    : `--require ${normalizedPreload}`;
  const baseFlags = ['--expose-gc', requireArg, '--max-old-space-size=512', ...extraFlags];
  const existing = process.env.NODE_OPTIONS ? process.env.NODE_OPTIONS.trim() : '';
  return existing ? `${existing} ${baseFlags.join(' ')}` : baseFlags.join(' ');
}

function spawnNextServer({ appPort, probePort, extraNodeFlags = [], profileDir = null }) {
  const nextBin = getNextBinPath();
  if (!nextBin) {
    throw new Error('Could not find node_modules/next/dist/bin/next.');
  }

  const nodeOptions = buildNodeOptions(PRELOAD_PATH, extraNodeFlags);
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    NODE_OPTIONS: nodeOptions,
    PERF_PROBE: '1',
    PERF_PROBE_PORT: String(probePort),
    PORT: String(appPort),
    HOSTNAME: APP_HOST,
    NEXT_TELEMETRY_DISABLED: '1',
  };

  const spawnArgs = [nextBin, 'start', '-H', APP_HOST, '-p', String(appPort)];
  const child = spawn(process.execPath, spawnArgs, {
    cwd: profileDir || REPO_ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  });

  const logs = [];
  const appendLog = (chunk) => {
    const text = chunk.toString('utf8');
    logs.push(text);
    if (logs.length > 80) logs.shift();
  };
  child.stdout.on('data', appendLog);
  child.stderr.on('data', appendLog);

  const state = {
    child,
    exited: false,
    exitCode: null,
    signal: null,
    logs,
  };

  child.on('exit', (code, signal) => {
    state.exited = true;
    state.exitCode = code;
    state.signal = signal;
  });

  return state;
}

async function terminateProcessTree(childState) {
  if (!childState || !childState.child || !childState.child.pid) return;
  const pid = childState.child.pid;
  if (childState.exited) return;

  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
      });
    } else {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        process.kill(pid, 'SIGTERM');
      }
      await sleep(1_500);
      if (!childState.exited) {
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {
          process.kill(pid, 'SIGKILL');
        }
      }
    }
  } catch {
    // Ignore errors when process has already exited.
  }

  const waitUntil = Date.now() + 3_000;
  while (!childState.exited && Date.now() < waitUntil) {
    await sleep(100);
  }
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return roundTwo(sorted[index]);
}

async function runWarmup(appPort, routes) {
  const allTargets = Array.from(new Set([...routes.staticRoutes, ...routes.dynamicRoutes]));
  let completed = 0;
  let errors = 0;

  for (let i = 0; i < WARMUP_REQUESTS; i += 1) {
    const target = allTargets[i % allTargets.length];
    const url = `http://${APP_HOST}:${appPort}${target}`;
    const res = await httpGet(url, 15_000);
    completed += 1;
    if (!res.ok || res.statusCode >= 500) {
      errors += 1;
    }
  }

  return { completed, errors };
}

async function runLoadWave({ appPort, routes, waveTag, durationMs, concurrency }) {
  const endTime = Date.now() + durationMs;
  const latencies = [];
  let totalRequests = 0;
  let status5xx = 0;
  let networkErrors = 0;
  let counter = 0;

  const worker = async () => {
    while (Date.now() < endTime) {
      counter += 1;
      const useDynamic = counter % 2 === 0;
      let targetPath;
      if (useDynamic) {
        const base = routes.dynamicRoutes[counter % routes.dynamicRoutes.length];
        const sep = base.includes('?') ? '&' : '?';
        const uniqueId = `${counter}_${crypto.randomBytes(3).toString('hex')}`;
        targetPath = `${base}${sep}q=audit_${waveTag}_${uniqueId}`;
      } else {
        targetPath = routes.staticRoutes[counter % routes.staticRoutes.length];
      }

      const url = `http://${APP_HOST}:${appPort}${targetPath}`;
      const res = await httpGet(url, 15_000);
      totalRequests += 1;
      latencies.push(res.latencyMs);

      if (!res.ok) {
        networkErrors += 1;
      } else if (res.statusCode >= 500) {
        status5xx += 1;
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  return {
    totalRequests,
    status5xx,
    networkErrors,
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    p99LatencyMs: percentile(latencies, 99),
  };
}

function parseCpuProfile(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const nodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  const totalSamples = Array.isArray(raw.samples) ? raw.samples.length : 0;
  const hitMap = new Map();

  for (const node of nodes) {
    const hits = typeof node.hitCount === 'number' ? node.hitCount : 0;
    if (hits <= 0) continue;
    const frame = node.callFrame || {};
    const fnName = frame.functionName || '(anonymous)';
    const url = frame.url || '(native)';
    const line = typeof frame.lineNumber === 'number' ? frame.lineNumber + 1 : 0;
    const col = typeof frame.columnNumber === 'number' ? frame.columnNumber + 1 : 0;
    const key = `${fnName}|${url}|${line}|${col}`;
    const existing = hitMap.get(key) || {
      functionName: fnName,
      url,
      line,
      column: col,
      hitCount: 0,
    };
    existing.hitCount += hits;
    hitMap.set(key, existing);
  }

  return Array.from(hitMap.values())
    .sort((a, b) => b.hitCount - a.hitCount)
    .slice(0, 10)
    .map((item) => ({
      ...item,
      hitSharePercent:
        totalSamples > 0 ? roundTwo((item.hitCount / totalSamples) * 100) : 0,
    }));
}

function parseHeapProfile(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const head = raw.head;
  if (!head) return [];

  const siteMap = new Map();

  function walk(node) {
    if (!node) return;
    const selfSize = typeof node.selfSize === 'number' ? node.selfSize : 0;
    if (selfSize > 0) {
      const frame = node.callFrame || {};
      const fnName = frame.functionName || '(anonymous)';
      const url = frame.url || '(native)';
      const line = typeof frame.lineNumber === 'number' ? frame.lineNumber + 1 : 0;
      const col = typeof frame.columnNumber === 'number' ? frame.columnNumber + 1 : 0;
      const key = `${fnName}|${url}|${line}|${col}`;
      const existing = siteMap.get(key) || {
        functionName: fnName,
        url,
        line,
        column: col,
        selfSizeBytes: 0,
      };
      existing.selfSizeBytes += selfSize;
      siteMap.set(key, existing);
    }

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child);
      }
    }
  }

  walk(head);

  return Array.from(siteMap.values())
    .sort((a, b) => b.selfSizeBytes - a.selfSizeBytes)
    .slice(0, 10)
    .map((item) => ({
      functionName: item.functionName,
      url: item.url,
      line: item.line,
      column: item.column,
      selfSizeBytes: item.selfSizeBytes,
      selfSizeMB: roundTwo(item.selfSizeBytes / (1024 * 1024)),
    }));
}

function extractTopProfiles(profileFiles) {
  const cpuHotFunctions = [];
  const heapCallSites = [];

  for (const file of profileFiles) {
    const fullPath = path.join(PROFILES_DIR, file);
    try {
      if (file.endsWith('.cpuprofile')) {
        cpuHotFunctions.push(...parseCpuProfile(fullPath));
      } else if (file.endsWith('.heapprofile')) {
        heapCallSites.push(...parseHeapProfile(fullPath));
      }
    } catch {
      // Skip malformed profile artifacts cleanly.
    }
  }

  const topCpu = cpuHotFunctions
    .sort((a, b) => b.hitCount - a.hitCount)
    .slice(0, 10);
  const topHeap = heapCallSites
    .sort((a, b) => b.selfSizeBytes - a.selfSizeBytes)
    .slice(0, 10);

  return {
    generatedAt: new Date().toISOString(),
    profileFiles,
    topCpuHotFunctions: topCpu,
    topHeapAllocationSites: topHeap,
  };
}

async function runProfilingPass(routes) {
  ensureDir(PROFILES_DIR);

  // Remove old profiles so the summary strictly reflects the current run.
  for (const existing of fs.readdirSync(PROFILES_DIR)) {
    if (existing.endsWith('.cpuprofile') || existing.endsWith('.heapprofile')) {
      fs.unlinkSync(path.join(PROFILES_DIR, existing));
    }
  }

  const normalizedProfilesDir = PROFILES_DIR.replace(/\\/g, '/');
  const extraFlags = [
    '--cpu-prof',
    `--cpu-prof-dir=${normalizedProfilesDir}`,
    '--heap-prof',
    `--heap-prof-dir=${normalizedProfilesDir}`,
  ];

  let profileServer = null;
  try {
    profileServer = spawnNextServer({
      appPort: PROFILE_APP_PORT,
      probePort: PROFILE_PROBE_PORT,
      extraNodeFlags: extraFlags,
    });
    await waitForServerReady(PROFILE_APP_PORT, PROFILE_PROBE_PORT, profileServer);
    await runLoadWave({
      appPort: PROFILE_APP_PORT,
      routes,
      waveTag: 'prof',
      durationMs: PROFILE_DURATION_MS,
      concurrency: 6,
    });
  } finally {
    await terminateProcessTree(profileServer);
  }

  // Wait briefly for V8 to finish flushing profile files to disk.
  await sleep(1_000);

  const profileFiles = fs
    .readdirSync(PROFILES_DIR)
    .filter((f) => f.endsWith('.cpuprofile') || f.endsWith('.heapprofile'))
    .sort();

  const summary = extractTopProfiles(profileFiles);
  fs.writeFileSync(PROFILE_SUMMARY_PATH, JSON.stringify(summary, null, 2), 'utf8');
  return summary;
}

function evaluateChecks(deltas) {
  const failedChecks = [];
  if (deltas.wave1ToWave2HeapMB > THRESHOLDS.heapDeltaMB) {
    failedChecks.push(
      `wave1ToWave2HeapMB (${deltas.wave1ToWave2HeapMB} MB) > ${THRESHOLDS.heapDeltaMB} MB`,
    );
  }
  if (deltas.wave1ToWave2ArrayBuffersMB > THRESHOLDS.arrayBuffersDeltaMB) {
    failedChecks.push(
      `wave1ToWave2ArrayBuffersMB (${deltas.wave1ToWave2ArrayBuffersMB} MB) > ${THRESHOLDS.arrayBuffersDeltaMB} MB`,
    );
  }
  if (deltas.wave1ToWave2RssMB > THRESHOLDS.rssDeltaMB) {
    failedChecks.push(
      `wave1ToWave2RssMB (${deltas.wave1ToWave2RssMB} MB) > ${THRESHOLDS.rssDeltaMB} MB`,
    );
  }
  if (deltas.idleCpuDeltaMs > THRESHOLDS.idleCpuDeltaMs) {
    failedChecks.push(
      `idleCpuDeltaMs (${deltas.idleCpuDeltaMs} ms) > ${THRESHOLDS.idleCpuDeltaMs} ms`,
    );
  }
  if (deltas.p95LatencyMs > THRESHOLDS.p95LatencyMs) {
    failedChecks.push(
      `p95LatencyMs (${deltas.p95LatencyMs} ms) > ${THRESHOLDS.p95LatencyMs} ms`,
    );
  }
  if (deltas.error5xxCount > THRESHOLDS.maxError5xxCount) {
    failedChecks.push(
      `error5xxCount (${deltas.error5xxCount}) > ${THRESHOLDS.maxError5xxCount}`,
    );
  }
  if (deltas.exitCode === 134 || deltas.exitCode === 137) {
    failedChecks.push(`Fatal server crash exit code (${deltas.exitCode})`);
  }
  return failedChecks;
}

async function main() {
  const nextBuildDir = path.join(REPO_ROOT, '.next');
  if (!fs.existsSync(nextBuildDir)) {
    console.error(
      '[ram-cpu-auditor] ERROR: Missing .next production build directory. Run "pnpm build" (or "npm run build") first without editing application code.',
    );
    process.exitCode = 1;
    return;
  }

  if (!fs.existsSync(PRELOAD_PATH)) {
    console.error(`[ram-cpu-auditor] ERROR: Missing telemetry preload at ${PRELOAD_PATH}`);
    process.exitCode = 1;
    return;
  }

  ensureDir(REPORT_DIR);

  const workingTreeCleanBefore = getWorkingTreeCleanBefore();
  const gitHead = runGit(['rev-parse', 'HEAD']) || 'unknown';
  const routes = discoverRoutes();

  console.log(
    `[ram-cpu-auditor] Starting deterministic audit on port ${APP_PORT} (probe ${PROBE_PORT}). Route source: ${routes.source}`,
  );
  console.log(
    `[ram-cpu-auditor] Static routes: ${routes.staticRoutes.join(', ')} | Dynamic routes: ${routes.dynamicRoutes.join(', ')}`,
  );

  let serverState = null;
  let metrics = {
    baseline: null,
    afterWave1: null,
    afterWave2: null,
    afterIdle: null,
  };
  let warmupStats = null;
  let wave1Stats = null;
  let wave2Stats = null;
  let fatalExitCode = 0;

  try {
    serverState = spawnNextServer({
      appPort: APP_PORT,
      probePort: PROBE_PORT,
    });
    await waitForServerReady(APP_PORT, PROBE_PORT, serverState);

    // Phase 1: Warm-up
    console.log(`[ram-cpu-auditor] Phase 1/5: Warm-up (${WARMUP_REQUESTS} requests)...`);
    warmupStats = await runWarmup(APP_PORT, routes);

    // Phase 2: Baseline snapshot
    console.log('[ram-cpu-auditor] Phase 2/5: Capturing baseline metrics...');
    metrics.baseline = await fetchMetrics(PROBE_PORT);

    // Phase 3: Wave 1 load
    console.log(
      `[ram-cpu-auditor] Phase 3/5: Wave 1 (${WAVE_DURATION_MS / 1000}s, ${WAVE_CONCURRENCY} concurrency)...`,
    );
    wave1Stats = await runLoadWave({
      appPort: APP_PORT,
      routes,
      waveTag: 'w1',
      durationMs: WAVE_DURATION_MS,
      concurrency: WAVE_CONCURRENCY,
    });
    await sleep(WAVE1_SETTLE_MS);
    metrics.afterWave1 = await fetchMetrics(PROBE_PORT);

    // Phase 4: Wave 2 load
    console.log(
      `[ram-cpu-auditor] Phase 4/5: Wave 2 (${WAVE_DURATION_MS / 1000}s, ${WAVE_CONCURRENCY} concurrency)...`,
    );
    wave2Stats = await runLoadWave({
      appPort: APP_PORT,
      routes,
      waveTag: 'w2',
      durationMs: WAVE_DURATION_MS,
      concurrency: WAVE_CONCURRENCY,
    });
    await sleep(WAVE2_COOLDOWN_MS);
    metrics.afterWave2 = await fetchMetrics(PROBE_PORT);

    // Phase 5: Idle CPU & orphan handle check
    console.log(
      `[ram-cpu-auditor] Phase 5/5: Idle CPU & handle check (${IDLE_CHECK_MS / 1000}s zero traffic)...`,
    );
    await sleep(IDLE_CHECK_MS);
    metrics.afterIdle = await fetchMetrics(PROBE_PORT);
  } catch (err) {
    console.error(`[ram-cpu-auditor] Audit runtime error: ${err.message}`);
    if (serverState && serverState.exitCode !== null) {
      fatalExitCode = serverState.exitCode;
    } else {
      fatalExitCode = 1;
    }
  } finally {
    // Capture exit code before forced teardown so Windows taskkill does not masquerade as a crash.
    if (
      serverState &&
      serverState.exited &&
      typeof serverState.exitCode === 'number' &&
      serverState.exitCode !== 0 &&
      fatalExitCode === 0
    ) {
      fatalExitCode = serverState.exitCode;
    }
    await terminateProcessTree(serverState);
  }

  const exitCode = fatalExitCode;

  const wave1ToWave2HeapMB =
    metrics.afterWave1 && metrics.afterWave2
      ? roundTwo(metrics.afterWave2.heapUsedMB - metrics.afterWave1.heapUsedMB)
      : 0;
  const wave1ToWave2ArrayBuffersMB =
    metrics.afterWave1 && metrics.afterWave2
      ? roundTwo(metrics.afterWave2.arrayBuffersMB - metrics.afterWave1.arrayBuffersMB)
      : 0;
  const wave1ToWave2RssMB =
    metrics.afterWave1 && metrics.afterWave2
      ? roundTwo(metrics.afterWave2.rssMB - metrics.afterWave1.rssMB)
      : 0;
  const idleCpuDeltaMs =
    metrics.afterWave2 && metrics.afterIdle
      ? roundTwo(
          metrics.afterIdle.cpuUserMs -
            metrics.afterWave2.cpuUserMs +
            (metrics.afterIdle.cpuSystemMs - metrics.afterWave2.cpuSystemMs),
        )
      : 0;
  const activeHandlesDrift =
    metrics.baseline && metrics.afterIdle
      ? metrics.afterIdle.activeHandlesCount - metrics.baseline.activeHandlesCount
      : 0;
  const p95LatencyMs = roundTwo(
    Math.max(wave1Stats ? wave1Stats.p95LatencyMs : 0, wave2Stats ? wave2Stats.p95LatencyMs : 0),
  );
  const error5xxCount =
    (wave1Stats ? wave1Stats.status5xx : 0) + (wave2Stats ? wave2Stats.status5xx : 0);

  const deltas = {
    wave1ToWave2HeapMB,
    wave1ToWave2ArrayBuffersMB,
    wave1ToWave2RssMB,
    idleCpuDeltaMs,
    activeHandlesDrift,
    p95LatencyMs,
    error5xxCount,
    exitCode,
  };

  const failedChecks = evaluateChecks(deltas);
  const verdict = failedChecks.length === 0 ? 'PASS' : 'FAIL';

  let profileSummaryGenerated = false;
  if (verdict === 'FAIL') {
    console.log(
      '[ram-cpu-auditor] Threshold failure detected. Running focused CPU/Heap profiling pass...',
    );
    try {
      await runProfilingPass(routes);
      profileSummaryGenerated = true;
      console.log(`[ram-cpu-auditor] Wrote profile summary to ${PROFILE_SUMMARY_PATH}`);
    } catch (err) {
      console.error(`[ram-cpu-auditor] Profiling pass failed: ${err.message}`);
    }
  }

  const metricsPayload = {
    routes,
    warmup: warmupStats,
    wave1: wave1Stats,
    wave2: wave2Stats,
    metrics,
    deltas,
  };
  const sha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(metricsPayload))
    .digest('hex');

  const report = {
    runId: crypto.randomUUID(),
    generatedAt: new Date().toISOString(),
    gitHead,
    workingTreeCleanBefore,
    thresholds: THRESHOLDS,
    metrics,
    loadStats: {
      warmup: warmupStats,
      wave1: wave1Stats,
      wave2: wave2Stats,
    },
    routes,
    deltas,
    verdict,
    failedChecks,
    profileSummaryGenerated,
    sha256,
  };

  fs.writeFileSync(PERF_REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
  console.log(`[ram-cpu-auditor] Report written: ${PERF_REPORT_PATH}`);
  console.log(`[ram-cpu-auditor] Verdict: ${verdict} | runId: ${report.runId}`);
  if (failedChecks.length > 0) {
    console.log(`[ram-cpu-auditor] Failed checks: ${failedChecks.join('; ')}`);
  }
}

main().catch((err) => {
  console.error(`[ram-cpu-auditor] Fatal error: ${err.stack || err.message}`);
  process.exitCode = 1;
});
