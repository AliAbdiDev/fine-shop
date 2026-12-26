// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  FakeClock,
  FakeFileSliceReader,
  FakeLogger,
  FakePageLifecycle,
  FakeVisibility,
  createFakePorts,
} from './fake-ports';
import {
  buildJpegBytes,
  buildPngBytes,
  buildWebpBytes,
  concatBytes,
  makeFile,
} from './fixtures';
import { inspectImageBytes } from '../core/binary-inspector';
import { createOptimizerEngine } from '../core/optimizer-engine';
import { createWorkerHost } from '../runtime/worker-host';

import type { WorkerEncodeResponse } from '../core/ports';
import type {
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../runtime/optimizer.worker';
import type { ImageInspection, OptimizationStrategy } from '../types';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeDummyInspection(): ImageInspection {
  return {
    format: 'jpeg',
    mimeType: 'image/jpeg',
    claimedMimeType: 'image/jpeg',
    bytesInspected: 64,
    fileSize: 2048,
    width: 800,
    height: 600,
    orientedWidth: 800,
    orientedHeight: 600,
    orientation: 1,
    hasAlpha: false,
    isAnimated: false,
    isProgressive: false,
    hasMetadata: false,
    hasExif: false,
    hasIcc: false,
    hasXmp: false,
    colorSpace: 'srgb',
    unreadable: false,
  };
}

function makeDummyStrategy(preferWasm = true): OptimizationStrategy {
  return {
    preset: 'product',
    deviceTier: 'high',
    requestedMaxDimension: 1600,
    effectiveMaxDimension: 1600,
    targetWidth: 800,
    targetHeight: 600,
    stepDownDimensions: [],
    quality: 0.82,
    jpegQuality: 0.85,
    stripMetadata: true,
    allowJpegFallback: true,
    convertToSrgb: false,
    preferWasm,
    targetMimeType: 'image/webp',
    webpEncodeOptions: {
      quality: 82,
      target_size: 0,
      pass: 1,
      lossless: 0,
      method: 4,
      low_memory: 0,
    },
    limits: {
      maxDecodeDimension: 4096,
      maxDecodePixels: 16_777_216,
      maxAspectRatio: 20,
    },
    skipReason: null,
    fallbackReason: null,
  };
}

describe('adversarial edge cases & race probes', () => {
  describe('binary-inspector truncated headers and SVG disguises', () => {
    it('handles truncated JPEG APP1 EXIF, APP2 ICC, and truncated SOF0 safely', async () => {
      const reader = new FakeFileSliceReader();

      // Truncated APP1 claiming length 40 but cut off after 12 bytes
      const truncApp1 = new Uint8Array([
        0xff, 0xd8, 0xff, 0xe1, 0x00, 0x28, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
        0x49, 0x49,
      ]);
      const app1Res = await inspectImageBytes(
        makeFile(truncApp1, 'trunc-app1.jpg'),
        reader,
      );
      expect(app1Res.format).toBe('jpeg');
      expect(app1Res.orientation).toBe(1);
      expect(app1Res.width).toBeNull();

      // Truncated APP2 ICC claiming length 64 but cut off inside ICC_PROFILE
      const truncApp2 = new Uint8Array([
        0xff, 0xd8, 0xff, 0xe2, 0x00, 0x40, 0x49, 0x43, 0x43, 0x5f, 0x50, 0x52,
        0x4f, 0x46, 0x49, 0x4c, 0x45, 0x00, 0x01, 0x01,
      ]);
      const app2Res = await inspectImageBytes(
        makeFile(truncApp2, 'trunc-app2.jpg'),
        reader,
      );
      expect(app2Res.format).toBe('jpeg');
      expect(app2Res.hasIcc).toBe(true);
      expect(app2Res.width).toBeNull();

      // Truncated SOF0 before width/height bytes
      const truncSof = new Uint8Array([
        0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x58,
      ]);
      const sofRes = await inspectImageBytes(
        makeFile(truncSof, 'trunc-sof.jpg'),
        reader,
      );
      expect(sofRes.format).toBe('jpeg');
      expect(sofRes.width).toBeNull();
      expect(sofRes.height).toBeNull();
    });

    it('handles truncated WebP, GIF, BMP, and HEIC headers without throwing', async () => {
      const reader = new FakeFileSliceReader();

      // Truncated RIFF....WEBP (too short for any chunk)
      const truncWebp = new Uint8Array([
        0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
        0x56, 0x50, 0x38, 0x20,
      ]);
      const webpRes = await inspectImageBytes(
        makeFile(truncWebp, 'trunc.webp'),
        reader,
      );
      expect(webpRes.format).toBe('webp');
      expect(webpRes.width).toBeNull();

      // Truncated GIF (< 13 bytes)
      const truncGif = new TextEncoder().encode('GIF89a\x10\x00');
      const gifRes = await inspectImageBytes(
        makeFile(truncGif, 'trunc.gif'),
        reader,
      );
      expect(gifRes.format).toBe('gif');
      expect(gifRes.width).toBeNull();

      // Truncated BMP (< 26 bytes)
      const truncBmp = new Uint8Array([0x42, 0x4d, 0x10, 0x00, 0x00, 0x00]);
      const bmpRes = await inspectImageBytes(
        makeFile(truncBmp, 'trunc.bmp'),
        reader,
      );
      expect(bmpRes.format).toBe('bmp');
      expect(bmpRes.width).toBeNull();

      // Truncated ISOBMFF (< 12 bytes)
      const truncHeic = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]);
      const heicRes = await inspectImageBytes(
        makeFile(truncHeic, 'trunc.heic'),
        reader,
      );
      expect(heicRes.format).toBe('unknown');
    });

    it('detects BOM+XML+whitespace+<svg\\n disguise and does not misclassify <svgFake/> as SVG', async () => {
      const reader = new FakeFileSliceReader();

      const bomXmlWhitespaceSvg = concatBytes(
        new Uint8Array([0xef, 0xbb, 0xbf]),
        new TextEncoder().encode(
          ' \t\r\n<?xml version="1.0"?>\n  <!-- comment -->\n<svg\nwidth="10" height="10"></svg>',
        ),
      );
      const svgRes = await inspectImageBytes(
        makeFile(bomXmlWhitespaceSvg, 'disguised.png', 'image/png'),
        reader,
      );
      expect(svgRes.format).toBe('svg');
      expect(svgRes.mimeType).toBe('image/svg+xml');

      const fakeXml = concatBytes(
        new Uint8Array([0xef, 0xbb, 0xbf]),
        new TextEncoder().encode('<?xml version="1.0"?><svgFake></svgFake>'),
      );
      const nonSvgRes = await inspectImageBytes(
        makeFile(fakeXml, 'not-svg.jpg', 'image/jpeg'),
        reader,
      );
      expect(nonSvgRes.format).toBe('unknown');
    });
  });

  describe('optimizer-engine mid-flight races', () => {
    it('ignores stale worker failure when resetCircuitBreaker() is called mid-flight', async () => {
      const { ports, workerHost, fallbackEncoder } = createFakePorts();
      const engine = createOptimizerEngine(ports, {
        failureThreshold: 1,
        cooldownMs: 30_000,
      });

      const pending = createDeferred<WorkerEncodeResponse>();
      workerHost.setHandler(() => pending.promise);
      fallbackEncoder.setHandler(() => ({
        ok: true,
        bytes: buildWebpBytes({ width: 800, height: 600, payloadPadding: 50 }),
        mimeType: 'image/webp',
        width: 800,
        height: 600,
        executionPath: 'main-thread-webp',
      }));

      const file = makeFile(
        buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
        'reset-race.jpg',
        'image/jpeg',
      );

      const jobPromise = engine.optimizeImage(file);
      await new Promise((r) => setTimeout(r, 0));

      // Reset breaker while job is in-flight
      engine.resetCircuitBreaker();
      expect(engine.getCircuitBreakerSnapshot().breakerEpoch).toBe(1);

      // Now in-flight job fails with WORKER_FAILED
      pending.resolve({ ok: false, reason: 'WORKER_FAILED' });
      const res = await jobPromise;

      expect(res.status).toBe('optimized');
      expect(engine.getCircuitBreakerSnapshot()).toMatchObject({
        state: 'CLOSED',
        consecutiveFailures: 0,
        breakerEpoch: 1,
      });
    });

    it('handles dispose() mid-batch in optimizeImages() without hanging or scheduling idle recycle', async () => {
      const { ports, workerHost } = createFakePorts();
      const engine = createOptimizerEngine(ports);
      const pendingFirst = createDeferred<WorkerEncodeResponse>();

      workerHost.setHandler(() => pendingFirst.promise);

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
        makeFile(
          buildJpegBytes({ width: 800, height: 600, comPaddingBytes: 500 }),
          '3.jpg',
          'image/jpeg',
        ),
      ];

      const batchPromise = engine.optimizeImages(files);
      await new Promise((r) => setTimeout(r, 0));

      engine.dispose();
      const results = await batchPromise;

      expect(results).toHaveLength(3);
      for (const r of results) {
        expect(r.status).toBe('fallback');
        expect(r.reason).toBe('OPTIMIZER_DISPOSED');
        expect(r.metrics.metadataStripped).toBe(false);
      }
      expect(workerHost.scheduleBatchIdleRecycleCalls).toHaveLength(0);
    });

    it('returns SILENT_PNG_PREVENTED with metadataStripped: false when CSP_BLOCKED downgrades an alpha image with no WebP main canvas', async () => {
      const { ports, workerHost } = createFakePorts({
        supportsNativeWebpMain: false,
      });
      const engine = createOptimizerEngine(ports);

      workerHost.setHandler(() => ({
        ok: false,
        reason: 'CSP_BLOCKED',
        isFatalCapability: true,
      }));

      const alphaPng = makeFile(
        buildPngBytes({ width: 600, height: 600, colorType: 6, idatSize: 1000 }),
        'alpha.png',
        'image/png',
      );

      const res = await engine.optimizeImage(alphaPng);

      expect(res.status).toBe('fallback');
      expect(res.reason).toBe('SILENT_PNG_PREVENTED');
      expect(res.file).toBe(alphaPng);
      expect(res.metrics.metadataStripped).toBe(false);
    });
  });

  describe('worker-host runtime resilience (mocked Worker in Node)', () => {
    it('filters stale { epoch, jobId } messages, caches loadWasm bytes across recycles, pauses watchdog while hidden, and aborts on pagehide', async () => {
      interface MockWorkerInstance {
        onmessage: ((event: MessageEvent<WorkerOutboundMessage>) => void) | null;
        onerror: ((event: ErrorEvent) => void) | null;
        onmessageerror: (() => void) | null;
        terminated: boolean;
        posted: WorkerInboundMessage[];
        postMessage: (msg: WorkerInboundMessage) => void;
        terminate: () => void;
      }

      const workers: MockWorkerInstance[] = [];
      const originalWorker = globalThis.Worker;

      class StubWorker implements MockWorkerInstance {
        onmessage: ((event: MessageEvent<WorkerOutboundMessage>) => void) | null =
          null;
        onerror: ((event: ErrorEvent) => void) | null = null;
        onmessageerror: (() => void) | null = null;
        terminated = false;
        posted: WorkerInboundMessage[] = [];

        postMessage(msg: WorkerInboundMessage): void {
          this.posted.push(msg);
        }

        terminate(): void {
          this.terminated = true;
        }
      }

      globalThis.Worker = StubWorker as unknown as typeof Worker;
      // Hook constructor capture via proxy
      globalThis.Worker = new Proxy(StubWorker, {
        construct(target, args, newTarget) {
          const instance = Reflect.construct(
            target,
            args,
            newTarget,
          ) as MockWorkerInstance;
          workers.push(instance);
          return instance;
        },
      }) as unknown as typeof Worker;

      try {
        const clock = new FakeClock(10_000);
        const visibility = new FakeVisibility();
        const pageLifecycle = new FakePageLifecycle();
        const logger = new FakeLogger();

        const host = createWorkerHost({
          clock,
          visibility,
          pageLifecycle,
          logger,
        });

        let hookCalls = 0;
        const wasmBytes = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0]);
        const loadWasm = async (): Promise<Uint8Array> => {
          hookCalls += 1;
          return wasmBytes;
        };

        const dummyFile = makeFile(
          buildJpegBytes({ width: 800, height: 600 }),
          'test.jpg',
          'image/jpeg',
        );

        // 1. Visibility-aware watchdog: start while hidden -> must not timeout until visible
        visibility.setHidden(true);
        const job1Promise = host.encode({
          jobId: 1,
          file: dummyFile,
          strategy: makeDummyStrategy(true),
          inspection: makeDummyInspection(),
          wasmConfig: {
            wasmUrl: '/wasm/webp_enc.wasm',
            wasmSimdUrl: '/wasm/webp_enc_simd.wasm',
            loadWasm,
          },
          timeoutMs: 1_000,
        });

        await new Promise((r) => setTimeout(r, 0));
        expect(workers).toHaveLength(1);
        const w1 = workers[0]!;
        expect(w1.posted).toHaveLength(1);
        const firstInbound = w1.posted[0]!;
        expect(firstInbound.epoch).toBe(0);
        expect(firstInbound.jobId).toBe(1);
        expect(firstInbound.resolvedWasm.preloadedBytes).toBeInstanceOf(
          ArrayBuffer,
        );

        // Advancing clock while tab is hidden MUST NOT time out
        clock.advance(5_000);
        expect(w1.terminated).toBe(false);

        // Send stale epoch / wrong jobId messages -> MUST be ignored
        w1.onmessage?.({
          data: {
            type: 'result',
            epoch: 99,
            jobId: 1,
            response: { ok: false, reason: 'WORKER_FAILED' },
          },
        } as MessageEvent<WorkerOutboundMessage>);
        w1.onmessage?.({
          data: {
            type: 'result',
            epoch: 0,
            jobId: 999,
            response: { ok: false, reason: 'WORKER_FAILED' },
          },
        } as MessageEvent<WorkerOutboundMessage>);
        expect(w1.terminated).toBe(false);

        // Now become visible and advance 999ms (still alive), then 1ms -> TIMEOUT
        visibility.setHidden(false);
        clock.advance(999);
        expect(w1.terminated).toBe(false);
        clock.advance(1);
        expect(w1.terminated).toBe(true);

        const job1Res = await job1Promise;
        expect(job1Res).toMatchObject({ ok: false, reason: 'TIMEOUT' });

        // 2. Next job spawns new worker (epoch 1) and reuses cached loadWasm bytes without re-invoking hook
        const job2Promise = host.encode({
          jobId: 2,
          file: dummyFile,
          strategy: makeDummyStrategy(true),
          inspection: makeDummyInspection(),
          wasmConfig: {
            wasmUrl: '/wasm/webp_enc.wasm',
            wasmSimdUrl: '/wasm/webp_enc_simd.wasm',
            loadWasm,
          },
          timeoutMs: 5_000,
        });

        await new Promise((r) => setTimeout(r, 0));
        expect(workers).toHaveLength(2);
        expect(hookCalls).toBe(1);
        const w2 = workers[1]!;
        expect(w2.posted[0]?.epoch).toBe(1);
        expect(
          (w2.posted[0]?.resolvedWasm.preloadedBytes as ArrayBuffer).byteLength,
        ).toBe(wasmBytes.byteLength);

        // 3. pagehide while job 2 is in-flight terminates worker and settles ABORTED
        pageLifecycle.triggerPageHide();
        expect(w2.terminated).toBe(true);
        const job2Res = await job2Promise;
        expect(job2Res).toMatchObject({ ok: false, reason: 'ABORTED' });

        // 4. Does not eagerly call loadWasm when preferWasm is false (native Chromium/Firefox path)
        const hookCallsBeforeNative = hookCalls;
        const job3Promise = host.encode({
          jobId: 3,
          file: dummyFile,
          strategy: makeDummyStrategy(false),
          inspection: makeDummyInspection(),
          wasmConfig: {
            wasmUrl: '/wasm/webp_enc.wasm',
            wasmSimdUrl: '/wasm/webp_enc_simd.wasm',
            loadWasm,
          },
          timeoutMs: 5_000,
        });
        await new Promise((r) => setTimeout(r, 0));
        expect(hookCalls).toBe(hookCallsBeforeNative);
        const w3 = workers[2]!;
        w3.onmessage?.({
          data: {
            type: 'result',
            epoch: w3.posted[0]?.epoch ?? 2,
            jobId: 3,
            response: {
              ok: true,
              bytes: buildWebpBytes({ width: 800, height: 600, payloadPadding: 50 }),
              mimeType: 'image/webp',
              width: 800,
              height: 600,
              executionPath: 'worker-canvas',
            },
          },
        } as MessageEvent<WorkerOutboundMessage>);
        const job3Res = await job3Promise;
        expect(job3Res.ok).toBe(true);

        // 5. Grants 1500ms foreground resume grace buffer after hiding an active foreground job
        visibility.setHidden(false);
        const job4Promise = host.encode({
          jobId: 4,
          file: dummyFile,
          strategy: makeDummyStrategy(false),
          inspection: makeDummyInspection(),
          wasmConfig: {
            wasmUrl: '/wasm/webp_enc.wasm',
            wasmSimdUrl: '/wasm/webp_enc_simd.wasm',
          },
          timeoutMs: 1_000,
        });
        await new Promise((r) => setTimeout(r, 0));
        clock.advance(990); // 10ms remaining
        visibility.setHidden(true);
        clock.advance(10_000); // hidden: paused
        visibility.setHidden(false); // resume -> bumped to >= 1500ms grace
        clock.advance(1_499);
        expect(w3.terminated).toBe(false);
        clock.advance(1);
        expect(w3.terminated).toBe(true);
        expect(await job4Promise).toMatchObject({ ok: false, reason: 'TIMEOUT' });

        host.dispose();
      } finally {
        globalThis.Worker = originalWorker;
      }
    });
  });
});
