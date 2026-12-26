// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createFakePorts } from './fake-ports';
import {
  buildIsobmffBytes,
  buildJpegBytes,
  buildPngBytes,
  buildSilentPngPayload,
  buildWebpBytes,
  makeFile,
  makeSparseLargeFile,
} from './fixtures';
import { createOptimizerEngine } from '../core/optimizer-engine';
import {
  OPTIMIZER_PRESETS,
  createImageOptimizer,
  inspectImage as publicInspectImage,
  optimizeImage as publicOptimizeImage,
  optimizeImages as publicOptimizeImages,
} from '../index';

import type { WorkerEncodeResponse } from '../core/ports';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('optimizer-engine', () => {
  it('returns RUNTIME_UNSUPPORTED fallback safely in SSR/Node (isBrowser: false)', async () => {
    const { ports, fileReader, workerHost, fallbackEncoder } = createFakePorts({
      isBrowser: false,
    });
    const engine = createOptimizerEngine(ports);
    const file = makeFile(
      buildJpegBytes({ width: 800, height: 600 }),
      'product.jpg',
      'image/jpeg',
    );

    const res = await engine.optimizeImage(file);

    expect(res.status).toBe('fallback');
    expect(res.reason).toBe('RUNTIME_UNSUPPORTED');
    expect(res.file).toBe(file);
    expect(res.metrics.metadataStripped).toBe(false);
    expect(res.metrics.executionPath).toBe('passthrough');
    expect(fileReader.readLog).toHaveLength(0);
    expect(workerHost.requests).toHaveLength(0);
    expect(fallbackEncoder.requests).toHaveLength(0);
  });

  it('returns FILE_UNREADABLE fallback when FileSliceReader throws NotReadableError', async () => {
    const { ports, fileReader } = createFakePorts();
    const engine = createOptimizerEngine(ports);
    const file = makeFile(
      buildJpegBytes({ width: 800, height: 600 }),
      'locked.jpg',
      'image/jpeg',
    );
    fileReader.unreadableFiles.add(file);

    const res = await engine.optimizeImage(file);

    expect(res.status).toBe('fallback');
    expect(res.reason).toBe('FILE_UNREADABLE');
    expect(res.file).toBe(file);
    expect(res.inspection.unreadable).toBe(true);
    expect(res.metrics.metadataStripped).toBe(false);
  });

  it('optimizes successfully with metadataStripped: true, preserved lastModified, and sanitized Persian filename', async () => {
    const { ports, clock, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);
    const lastModified = 1_715_000_000_123;
    const inputBytes = buildJpegBytes({
      width: 2400,
      height: 1800,
      orientation: 6,
      iccProfile: 'display-p3',
      comPaddingBytes: 5000,
    });
    const file = makeFile(inputBytes, 'کفش-چرم.jpg', 'image/jpeg', lastModified);

    workerHost.setHandler((req) => {
      clock.advance(42);
      expect(req.strategy.convertToSrgb).toBe(true);
      expect(req.strategy.targetWidth).toBe(1200);
      expect(req.strategy.targetHeight).toBe(1600);
      return {
        ok: true,
        bytes: buildWebpBytes({ width: 1200, height: 1600, payloadPadding: 200 }),
        mimeType: 'image/webp',
        width: 1200,
        height: 1600,
        executionPath: 'worker-wasm',
      };
    });

    const res = await engine.optimizeImage(file);

    expect(res.status).toBe('optimized');
    expect(res.format).toBe('image/webp');
    expect(res.reason).toBeNull();
    expect(res.file.name).toBe('کفش-چرم.webp');
    expect(res.file.type).toBe('image/webp');
    expect(res.file.lastModified).toBe(lastModified);
    expect(res.metrics).toMatchObject({
      originalBytes: file.size,
      originalWidth: 1800,
      originalHeight: 2400,
      outputWidth: 1200,
      outputHeight: 1600,
      durationMs: 42,
      executionPath: 'worker-wasm',
      metadataStripped: true,
      usedJpegFallback: false,
      degradedReason: null,
    });
    expect(res.metrics.bytesSaved).toBeGreaterThan(0);
    expect(res.metrics.compressionRatio).toBeLessThan(1);
  });

  it('enforces bloat guard when output is >= original size with metadataStripped: false', async () => {
    const { ports, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);
    const inputBytes = buildJpegBytes({
      width: 1000,
      height: 800,
      orientation: 1,
      xmp: true,
    });
    const file = makeFile(inputBytes, 'compact.jpg', 'image/jpeg');

    workerHost.setHandler(() => ({
      ok: true,
      bytes: buildWebpBytes({
        width: 1000,
        height: 800,
        payloadPadding: inputBytes.byteLength + 500,
      }),
      mimeType: 'image/webp',
      width: 1000,
      height: 800,
      executionPath: 'worker-canvas',
    }));

    const res = await engine.optimizeImage(file);

    expect(res.status).toBe('skipped');
    expect(res.reason).toBe('BLOAT_GUARD');
    expect(res.file).toBe(file);
    expect(res.metrics.metadataStripped).toBe(false);
    expect(res.metrics.bytesSaved).toBe(0);
    expect(res.metrics.compressionRatio).toBe(1);
  });

  it('handles post-encode silent-PNG trap: retries JPEG for opaque images and rejects transparent images with SILENT_PNG_PREVENTED', async () => {
    const { ports, workerHost, fallbackEncoder } = createFakePorts();
    const engine = createOptimizerEngine(ports);

    // 1. Opaque JPEG: worker emits silent PNG, fallback emits silent PNG for WebP -> retries JPEG
    const opaqueBytes = buildJpegBytes({
      width: 1200,
      height: 900,
      comPaddingBytes: 2000,
    });
    const opaqueFile = makeFile(opaqueBytes, 'opaque.jpg', 'image/jpeg');

    workerHost.setHandler(() => ({
      ok: true,
      bytes: buildSilentPngPayload(600, 450),
      mimeType: 'image/webp',
      width: 600,
      height: 450,
      executionPath: 'worker-canvas',
    }));

    fallbackEncoder.setHandler((req) => {
      if (req.strategy.targetMimeType === 'image/webp') {
        return {
          ok: true,
          bytes: buildSilentPngPayload(600, 450),
          mimeType: 'image/webp',
          width: 600,
          height: 450,
          executionPath: 'main-thread-webp',
        };
      }
      return {
        ok: true,
        bytes: buildJpegBytes({ width: 600, height: 450 }),
        mimeType: 'image/jpeg',
        width: 600,
        height: 450,
        executionPath: 'main-thread-jpeg',
      };
    });

    const jpegRes = await engine.optimizeImage(opaqueFile);
    expect(jpegRes.status).toBe('optimized');
    expect(jpegRes.format).toBe('image/jpeg');
    expect(jpegRes.file.name).toBe('opaque.jpg');
    expect(jpegRes.metrics.usedJpegFallback).toBe(true);
    expect(jpegRes.metrics.metadataStripped).toBe(true);
    expect(jpegRes.metrics.degradedReason).toBe('SILENT_PNG_PREVENTED');

    // 2. Transparent PNG: must NEVER silently emit JPEG or PNG -> SILENT_PNG_PREVENTED
    const alphaFile = makeFile(
      buildPngBytes({ width: 800, height: 800, colorType: 6, idatSize: 1000 }),
      'transparent.png',
      'image/png',
    );
    const alphaRes = await engine.optimizeImage(alphaFile);

    expect(alphaRes.status).toBe('fallback');
    expect(alphaRes.reason).toBe('SILENT_PNG_PREVENTED');
    expect(alphaRes.file).toBe(alphaFile);
    expect(alphaRes.metrics.metadataStripped).toBe(false);
  });

  it('caches HEIC_UNSUPPORTED on first real failure and skips subsequent HEIC jobs immediately', async () => {
    const { ports, runtimeDetector, workerHost, fallbackEncoder } =
      createFakePorts();
    const engine = createOptimizerEngine(ports);

    // No synthetic HEIC probe at startup
    expect(runtimeDetector.getHeicSupport()).toBeNull();

    workerHost.setHandler(() => ({
      ok: false,
      reason: 'HEIC_UNSUPPORTED',
    }));

    const heic1 = makeFile(
      buildIsobmffBytes('heic', ['mif1']),
      'photo1.heic',
      'image/heic',
    );
    const res1 = await engine.optimizeImage(heic1);

    expect(res1.status).toBe('fallback');
    expect(res1.reason).toBe('HEIC_UNSUPPORTED');
    expect(runtimeDetector.getHeicSupport()).toBe(false);
    expect(workerHost.requests).toHaveLength(1);
    expect(fallbackEncoder.requests).toHaveLength(0);

    // Second HEIC file short-circuits before enqueueing/calling worker or fallback
    const heic2 = makeFile(
      buildIsobmffBytes('heic', ['mif1']),
      'photo2.heic',
      'image/heic',
    );
    const res2 = await engine.optimizeImage(heic2);

    expect(res2.status).toBe('fallback');
    expect(res2.reason).toBe('HEIC_UNSUPPORTED');
    expect(workerHost.requests).toHaveLength(1);
    expect(fallbackEncoder.requests).toHaveLength(0);
  });

  it('degrades seamlessly from worker failure to main-thread fallback with truthful degradedReason', async () => {
    const { ports, workerHost, fallbackEncoder } = createFakePorts();
    const engine = createOptimizerEngine(ports);
    const file = makeFile(
      buildJpegBytes({ width: 1200, height: 900, comPaddingBytes: 1000 }),
      'item.jpg',
      'image/jpeg',
    );

    workerHost.setHandler(() => ({
      ok: false,
      reason: 'WORKER_FAILED',
      message: 'Worker crashed',
    }));

    fallbackEncoder.setHandler(() => ({
      ok: true,
      bytes: buildWebpBytes({ width: 1200, height: 900, payloadPadding: 50 }),
      mimeType: 'image/webp',
      width: 1200,
      height: 900,
      executionPath: 'main-thread-webp',
    }));

    const res = await engine.optimizeImage(file);

    expect(res.status).toBe('optimized');
    expect(res.metrics.executionPath).toBe('main-thread-webp');
    expect(res.metrics.degradedReason).toBe('WORKER_FAILED');
    expect(res.metrics.metadataStripped).toBe(true);
  });

  it('applies permanent downgrade on CSP_BLOCKED and WASM_DISABLED_LOCKDOWN without calling worker again', async () => {
    for (const lockdownReason of [
      'CSP_BLOCKED',
      'WASM_DISABLED_LOCKDOWN',
    ] as const) {
      const { ports, runtimeDetector, workerHost } = createFakePorts();
      const engine = createOptimizerEngine(ports);
      const file1 = makeFile(
        buildJpegBytes({ width: 1000, height: 800, comPaddingBytes: 1000 }),
        'a.jpg',
        'image/jpeg',
      );
      const file2 = makeFile(
        buildJpegBytes({ width: 1000, height: 800, comPaddingBytes: 1000 }),
        'b.jpg',
        'image/jpeg',
      );

      workerHost.setHandler(() => ({
        ok: false,
        reason: lockdownReason,
        isFatalCapability: true,
      }));

      const r1 = await engine.optimizeImage(file1);
      expect(r1.status).toBe('optimized');
      expect(r1.metrics.degradedReason).toBe(lockdownReason);
      expect(runtimeDetector.downgradeCalls).toEqual([lockdownReason]);
      expect(workerHost.requests).toHaveLength(1);

      const r2 = await engine.optimizeImage(file2);
      expect(r2.status).toBe('optimized');
      expect(r2.metrics.degradedReason).toBe(lockdownReason);

      if (lockdownReason === 'CSP_BLOCKED') {
        // CSP_BLOCKED skips worker permanently on subsequent jobs
        expect(workerHost.requests).toHaveLength(1);
      } else {
        // WASM_DISABLED_LOCKDOWN still allows worker if native WebP worker is supported, or downgrades WASM
        expect(engine.getCircuitBreakerSnapshot().state).toBe('CLOSED');
      }
    }
  });

  it('handles in-flight abort immediately and continues processing the next queued job', async () => {
    const { ports, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);

    const hangingJob1 = createDeferred<WorkerEncodeResponse>();
    let callIdx = 0;

    workerHost.setHandler((req) => {
      callIdx += 1;
      if (callIdx === 1) {
        return hangingJob1.promise;
      }
      return {
        ok: true,
        bytes: buildWebpBytes({
          width: req.strategy.targetWidth ?? 400,
          height: req.strategy.targetHeight ?? 300,
          payloadPadding: 50,
        }),
        mimeType: 'image/webp',
        width: req.strategy.targetWidth ?? 400,
        height: req.strategy.targetHeight ?? 300,
        executionPath: 'worker-canvas',
      };
    });

    const f1 = makeFile(
      buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
      'first.jpg',
      'image/jpeg',
    );
    const f2 = makeFile(
      buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
      'second.jpg',
      'image/jpeg',
    );

    const ac1 = new AbortController();
    const p1 = engine.optimizeImage(f1, { signal: ac1.signal });
    const p2 = engine.optimizeImage(f2);

    // Wait until job 1 enters workerHost.encode
    await new Promise((r) => setTimeout(r, 0));
    expect(workerHost.requests).toHaveLength(1);

    ac1.abort();
    const r1 = await p1;
    expect(r1.status).toBe('fallback');
    expect(r1.reason).toBe('ABORTED');
    expect(workerHost.abortInFlightCount).toBe(1);

    const r2 = await p2;
    expect(r2.status).toBe('optimized');
    expect(r2.file.name).toBe('second.webp');
    expect(engine.getCircuitBreakerSnapshot().state).toBe('CLOSED');

    // Late resolution of job 1 must be harmless
    hangingJob1.resolve({ ok: false, reason: 'WORKER_FAILED' });
    await Promise.resolve();
    expect(engine.getCircuitBreakerSnapshot().state).toBe('CLOSED');
  });

  it('does not deadlock circuit breaker when HALF_OPEN probe is aborted', async () => {
    const { ports, clock, workerHost, fallbackEncoder } = createFakePorts();
    const engine = createOptimizerEngine(ports, {
      failureThreshold: 1,
      cooldownMs: 10_000,
    });

    const f1 = makeFile(
      buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
      'trip.jpg',
      'image/jpeg',
    );
    workerHost.setHandler(() => ({ ok: false, reason: 'WORKER_FAILED' }));
    fallbackEncoder.setHandler(() => ({ ok: false, reason: 'ENCODE_FAILED' }));

    const tripRes = await engine.optimizeImage(f1);
    expect(tripRes.status).toBe('fallback');
    expect(engine.getCircuitBreakerSnapshot().state).toBe('OPEN');

    // Advance past cooldown -> next job enters HALF_OPEN as probe
    clock.advance(10_000);
    const hangingProbe = createDeferred<WorkerEncodeResponse>();
    workerHost.setHandler(() => hangingProbe.promise);

    const acProbe = new AbortController();
    const probePromise = engine.optimizeImage(f1, { signal: acProbe.signal });
    await new Promise((r) => setTimeout(r, 0));

    expect(engine.getCircuitBreakerSnapshot().state).toBe('HALF_OPEN');
    expect(engine.getCircuitBreakerSnapshot().halfOpenProbeInFlight).toBe(true);

    // Abort the HALF_OPEN probe
    acProbe.abort();
    const probeRes = await probePromise;
    expect(probeRes.reason).toBe('ABORTED');

    // Probe lock MUST be released while preserving HALF_OPEN
    expect(engine.getCircuitBreakerSnapshot().state).toBe('HALF_OPEN');
    expect(engine.getCircuitBreakerSnapshot().halfOpenProbeInFlight).toBe(false);

    // Subsequent job can probe and close the breaker
    workerHost.setHandler(() => ({
      ok: true,
      bytes: buildWebpBytes({ width: 800, height: 600, payloadPadding: 50 }),
      mimeType: 'image/webp',
      width: 800,
      height: 600,
      executionPath: 'worker-canvas',
    }));

    const recoveryRes = await engine.optimizeImage(f1);
    expect(recoveryRes.status).toBe('optimized');
    expect(engine.getCircuitBreakerSnapshot().state).toBe('CLOSED');
  });

  it('catches post-decode dimension traps when inspection had null dimensions', async () => {
    const { ports, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);

    // Metadata exceeds 512 KiB -> header width/height remain null in inspection
    const hugeMetaJpeg = buildJpegBytes({
      width: 13_000,
      height: 10_000,
      comPaddingBytes: 550_000,
    });
    const file = makeFile(hugeMetaJpeg, 'trap.jpg', 'image/jpeg');

    workerHost.setHandler(() => ({
      ok: true,
      bytes: buildWebpBytes({ width: 1600, height: 1230, payloadPadding: 50 }),
      mimeType: 'image/webp',
      width: 1600,
      height: 1230,
      originalWidth: 13_000,
      originalHeight: 10_000,
      executionPath: 'worker-canvas',
    }));

    const res = await engine.optimizeImage(file);
    expect(res.status).toBe('fallback');
    expect(res.reason).toBe('IMAGE_TOO_LARGE');
    expect(res.metrics.metadataStripped).toBe(false);
  });

  it('returns INVALID_INPUT for non-File runtime inputs without throwing or reading bytes', async () => {
    const { ports, fileReader, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);

    const nullRes = await engine.optimizeImage(null as unknown as File);
    expect(nullRes.status).toBe('fallback');
    expect(nullRes.reason).toBe('INVALID_INPUT');
    expect(nullRes.metrics.metadataStripped).toBe(false);
    expect(nullRes.metrics.originalBytes).toBe(0);

    const objRes = await engine.optimizeImage({} as unknown as File);
    expect(objRes.status).toBe('fallback');
    expect(objRes.reason).toBe('INVALID_INPUT');
    expect(fileReader.readLog).toHaveLength(0);
    expect(workerHost.requests).toHaveLength(0);
    expect(engine.getCircuitBreakerSnapshot().state).toBe('CLOSED');
  });

  it('rejects > maxInputBytes files before reading any header slice', async () => {
    const { ports, fileReader, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);
    const oversized = makeSparseLargeFile('huge.jpg', 55 * 1024 * 1024, 'image/jpeg');

    const res = await engine.optimizeImage(oversized);
    expect(res.status).toBe('fallback');
    expect(res.reason).toBe('IMAGE_TOO_LARGE');
    expect(fileReader.readLog).toHaveLength(0);
    expect(workerHost.requests).toHaveLength(0);
  });

  it('accepts 48MP (8064x6048) photos on mid/high tiers and rejects them on low tier (24MP/6144px cap)', async () => {
    const photo48mp = makeFile(
      buildJpegBytes({ width: 8064, height: 6048, comPaddingBytes: 5000 }),
      'iphone-48mp.jpg',
      'image/jpeg',
    );

    const midBundle = createFakePorts({ deviceTier: 'mid' });
    const midEngine = createOptimizerEngine(midBundle.ports);
    midBundle.workerHost.setHandler(() => ({
      ok: true,
      bytes: buildWebpBytes({ width: 1600, height: 1200, payloadPadding: 200 }),
      mimeType: 'image/webp',
      width: 1600,
      height: 1200,
      originalWidth: 8064,
      originalHeight: 6048,
      executionPath: 'worker-canvas',
    }));

    const midRes = await midEngine.optimizeImage(photo48mp);
    expect(midRes.status).toBe('optimized');
    expect(midRes.metrics.originalWidth).toBe(8064);
    expect(midRes.metrics.originalHeight).toBe(6048);
    expect(midRes.metrics.outputWidth).toBe(1600);
    expect(midRes.metrics.outputHeight).toBe(1200);

    const lowBundle = createFakePorts({ deviceTier: 'low' });
    const lowEngine = createOptimizerEngine(lowBundle.ports);
    const lowRes = await lowEngine.optimizeImage(photo48mp);
    expect(lowRes.status).toBe('fallback');
    expect(lowRes.reason).toBe('IMAGE_TOO_LARGE');
    expect(lowBundle.workerHost.requests).toHaveLength(0);
  });

  it('runs optimizeImages batch sequentially with isolated callbacks and triggers scheduleBatchIdleRecycle()', async () => {
    const { ports, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);

    const files = [
      makeFile(
        buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
        '1.jpg',
        'image/jpeg',
      ),
      makeFile(
        buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
        '2.jpg',
        'image/jpeg',
      ),
    ];

    const itemCompletions: Array<{ index: number; total: number; name: string }> = [];
    const progressCalls: Array<{ completed: number; total: number }> = [];

    const results = await engine.optimizeImages(files, {
      onItemComplete: (res, index, total) => {
        itemCompletions.push({ index, total, name: res.file.name });
        if (index === 0) {
          throw new Error('Caller callback error');
        }
      },
      onBatchProgress: (completed, total) => {
        progressCalls.push({ completed, total });
      },
    });

    expect(results).toHaveLength(2);
    expect(results[0]?.status).toBe('optimized');
    expect(results[1]?.status).toBe('optimized');
    expect(itemCompletions).toEqual([
      { index: 0, total: 2, name: '1.webp' },
      { index: 1, total: 2, name: '2.webp' },
    ]);
    expect(progressCalls).toEqual([
      { completed: 1, total: 2 },
      { completed: 2, total: 2 },
    ]);
    expect(workerHost.scheduleBatchIdleRecycleCalls).toHaveLength(1);
  });

  it('dispose() is idempotent, disposes workerHost, and returns OPTIMIZER_DISPOSED on subsequent calls', async () => {
    const { ports, workerHost } = createFakePorts();
    const engine = createOptimizerEngine(ports);

    engine.dispose();
    engine.dispose();

    expect(engine.isDisposed()).toBe(true);
    expect(workerHost.disposeCount).toBe(1);

    const file = makeFile(
      buildJpegBytes({ width: 800, height: 600 }),
      'after-dispose.jpg',
      'image/jpeg',
    );
    const res = await engine.optimizeImage(file);
    expect(res.status).toBe('fallback');
    expect(res.reason).toBe('OPTIMIZER_DISPOSED');
  });

  describe('public barrel (../index) SSR / Node.js safety', () => {
    it('exports OPTIMIZER_PRESETS and resolves optimizeImage, optimizeImages, inspectImage, and createImageOptimizer safely in Node.js', async () => {
      expect(Object.keys(OPTIMIZER_PRESETS).sort()).toEqual([
        'avatar',
        'document',
        'product',
        'thumbnail',
      ]);

      const file1 = makeFile(
        buildJpegBytes({ width: 800, height: 600 }),
        'ssr-1.jpg',
        'image/jpeg',
      );
      const file2 = makeFile(
        buildPngBytes({ width: 400, height: 400, colorType: 6 }),
        'ssr-2.png',
        'image/png',
      );

      const single = await publicOptimizeImage(file1);
      expect(single.status).toBe('fallback');
      expect(single.reason).toBe('RUNTIME_UNSUPPORTED');
      expect(single.file).toBe(file1);
      expect(single.metrics.metadataStripped).toBe(false);

      const batch = await publicOptimizeImages([file1, file2]);
      expect(batch).toHaveLength(2);
      expect(batch[0]?.status).toBe('fallback');
      expect(batch[0]?.reason).toBe('RUNTIME_UNSUPPORTED');
      expect(batch[1]?.status).toBe('fallback');
      expect(batch[1]?.reason).toBe('RUNTIME_UNSUPPORTED');

      const inspected = await publicInspectImage(file1);
      expect(inspected).toMatchObject({
        format: 'unknown',
        unreadable: true,
        bytesInspected: 0,
        fileSize: file1.size,
      });

      const ssrInstance = createImageOptimizer();
      expect(ssrInstance.getCircuitBreakerSnapshot().state).toBe('CLOSED');
      const instanceRes = await ssrInstance.optimizeImage(file1);
      expect(instanceRes.status).toBe('fallback');
      expect(instanceRes.reason).toBe('RUNTIME_UNSUPPORTED');
      ssrInstance.dispose();
      expect(ssrInstance.isDisposed()).toBe(true);

      // createImageOptimizer({ ports }) supports injected fake ports in Node.js
      const { ports } = createFakePorts();
      const diInstance = createImageOptimizer({ ports });
      const diInspection = await diInstance.inspectImage(file1);
      expect(diInspection.format).toBe('jpeg');
      expect(diInspection.unreadable).toBe(false);
    });
  });
});
