'use strict';

// Sidecar telemetry preload for Next.js server RAM and CPU auditing.
// Activated strictly when PERF_PROBE=1 to avoid interfering with normal runs.
if (process.env.PERF_PROBE !== '1') {
  return;
}

const http = require('node:http');

const PROBE_HOST = '127.0.0.1';
const PROBE_PORT = Number.parseInt(process.env.PERF_PROBE_PORT || '49999', 10);
const GLOBAL_KEY = '__nextjsRamCpuProbeServer';

// Prevent duplicate probe servers when Node spawns or re-requires modules in the same process.
if (globalThis[GLOBAL_KEY]) {
  return;
}

function flushGarbageCollector(cycles = 5) {
  return new Promise((resolve) => {
    if (typeof global.gc !== 'function') {
      resolve(false);
      return;
    }

    let remaining = cycles;

    const runCycle = () => {
      try {
        global.gc();
      } catch {
        resolve(false);
        return;
      }

      remaining -= 1;
      if (remaining <= 0) {
        resolve(true);
        return;
      }

      setImmediate(runCycle);
    };

    runCycle();
  });
}

function roundTwo(value) {
  return Math.round(value * 100) / 100;
}

function bytesToMB(bytes) {
  return roundTwo(bytes / (1024 * 1024));
}

function microsecondsToMs(microseconds) {
  return roundTwo(microseconds / 1000);
}

function getActiveHandlesCount() {
  if (typeof process._getActiveHandles === 'function') {
    return process._getActiveHandles().length;
  }
  return -1;
}

function getActiveRequestsCount() {
  if (typeof process._getActiveRequests === 'function') {
    return process._getActiveRequests().length;
  }
  return -1;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '').split('?')[0];

  if (req.method === 'GET' && urlPath === '/metrics') {
    const gcExposed = await flushGarbageCollector(5);
    const mem = process.memoryUsage();
    const cpu = process.cpuUsage();

    const payload = {
      timestamp: new Date().toISOString(),
      pid: process.pid,
      uptimeSec: roundTwo(process.uptime()),
      rssMB: bytesToMB(mem.rss),
      heapUsedMB: bytesToMB(mem.heapUsed),
      heapTotalMB: bytesToMB(mem.heapTotal),
      arrayBuffersMB: bytesToMB(mem.arrayBuffers || 0),
      externalMB: bytesToMB(mem.external || 0),
      cpuUserMs: microsecondsToMs(cpu.user),
      cpuSystemMs: microsecondsToMs(cpu.system),
      activeHandlesCount: getActiveHandlesCount(),
      activeRequestsCount: getActiveRequestsCount(),
      gcExposed,
    };

    const body = JSON.stringify(payload);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
    return;
  }

  if (req.method === 'GET' && urlPath === '/health') {
    const body = JSON.stringify({ status: 'ok', pid: process.pid });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Not Found' }));
});

// Do not keep the process alive solely for the probe server on graceful shutdown.
server.unref();

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    // Another worker/parent in the Next.js process tree may already hold the probe port.
    return;
  }
  console.error(`[ram-cpu-probe] Server error: ${err ? err.message : String(err)}`);
});

server.listen(PROBE_PORT, PROBE_HOST, () => {
  globalThis[GLOBAL_KEY] = server;
});

function closeProbeServer() {
  if (!server.listening) {
    return;
  }
  try {
    server.close();
  } catch {
    // Ignore close errors during shutdown.
  }
}

process.once('SIGTERM', closeProbeServer);
process.once('SIGINT', closeProbeServer);
process.once('exit', closeProbeServer);
