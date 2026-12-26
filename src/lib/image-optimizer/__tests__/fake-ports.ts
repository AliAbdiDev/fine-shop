import { buildWebpBytes } from './fixtures';

import type {
  ClockPort,
  FallbackEncodeRequest,
  FallbackEncodeResponse,
  FallbackEncoderPort,
  FileSliceReaderPort,
  LoggerPort,
  OptimizerPorts,
  PageLifecyclePort,
  PermanentCapabilityDowngradeReason,
  RuntimeCapabilities,
  RuntimeDetectorPort,
  VisibilityPort,
  WorkerEncodeRequest,
  WorkerEncodeResponse,
  WorkerHostPort,
  WorkerRecycleReason,
} from '../core/ports';

export class FakeClock implements ClockPort {
  private currentMs: number;
  private nextTimerId = 1;
  private readonly timers = new Map<
    number,
    { readonly fn: () => void; readonly fireAt: number }
  >();

  constructor(initialMs = 1_000_000) {
    this.currentMs = initialMs;
  }

  now(): number {
    return this.currentMs;
  }

  advance(ms: number): void {
    this.currentMs += ms;
    const ready: Array<[number, () => void]> = [];
    for (const [id, entry] of this.timers.entries()) {
      if (entry.fireAt <= this.currentMs) {
        ready.push([id, entry.fn]);
      }
    }
    for (const [id, fn] of ready) {
      this.timers.delete(id);
      fn();
    }
  }

  setTimeout(fn: () => void, ms: number): number {
    const id = this.nextTimerId++;
    this.timers.set(id, { fn, fireAt: this.currentMs + ms });
    return id;
  }

  clearTimeout(id: unknown): void {
    if (typeof id === 'number') {
      this.timers.delete(id);
    }
  }
}

export interface SliceReadRecord {
  readonly file: File;
  readonly start: number;
  readonly end: number;
}

export class FakeFileSliceReader implements FileSliceReaderPort {
  readonly readLog: SliceReadRecord[] = [];
  readonly virtualBackings = new Map<File, Uint8Array>();
  readonly unreadableFiles = new Set<File>();
  failOnSliceIndex: number | null = null;

  get maxReadEnd(): number {
    let max = 0;
    for (const rec of this.readLog) {
      if (rec.end > max) {
        max = rec.end;
      }
    }
    return max;
  }

  registerVirtualBacking(file: File, prefixBytes: Uint8Array): void {
    this.virtualBackings.set(file, prefixBytes);
  }

  async readSlice(file: File, start: number, end: number): Promise<Uint8Array> {
    const sliceIndex = this.readLog.length;
    const clampedStart = Math.max(0, start);
    const clampedEnd = Math.min(file.size, Math.max(clampedStart, end));
    this.readLog.push({ file, start: clampedStart, end: clampedEnd });

    if (
      this.unreadableFiles.has(file) ||
      this.failOnSliceIndex === sliceIndex
    ) {
      throw new DOMException('Simulated unreadable file', 'NotReadableError');
    }

    const virtual = this.virtualBackings.get(file);
    if (virtual) {
      const length = Math.max(0, clampedEnd - clampedStart);
      const out = new Uint8Array(length);
      if (clampedStart < virtual.byteLength) {
        const copyEnd = Math.min(virtual.byteLength, clampedEnd);
        out.set(virtual.subarray(clampedStart, copyEnd), 0);
      }
      return out;
    }

    const buffer = await file.slice(clampedStart, clampedEnd).arrayBuffer();
    return new Uint8Array(buffer);
  }
}

export function createDefaultCapabilities(
  overrides: Partial<RuntimeCapabilities> = {},
): RuntimeCapabilities {
  return {
    isBrowser: true,
    deviceTier: 'high',
    supportsWorker: true,
    supportsOffscreenCanvas: true,
    supportsNativeWebpWorker: true,
    supportsNativeWebpMain: true,
    supportsWasm: true,
    supportsSimd: true,
    heicSupported: null,
    isSafariOrIOS: false,
    permanentDowngradeReason: null,
    ...overrides,
  };
}

export class FakeRuntimeDetector implements RuntimeDetectorPort {
  capabilities: RuntimeCapabilities;
  readonly downgradeCalls: PermanentCapabilityDowngradeReason[] = [];
  readonly heicSupportUpdates: boolean[] = [];

  constructor(initial: Partial<RuntimeCapabilities> = {}) {
    this.capabilities = createDefaultCapabilities(initial);
  }

  async getCapabilities(): Promise<RuntimeCapabilities> {
    return this.capabilities;
  }

  markPermanentDowngrade(reason: PermanentCapabilityDowngradeReason): void {
    this.downgradeCalls.push(reason);
    this.capabilities = {
      ...this.capabilities,
      permanentDowngradeReason: reason,
      supportsWasm: false,
    };
  }

  getHeicSupport(): boolean | null {
    return this.capabilities.heicSupported;
  }

  setHeicSupport(supported: boolean): void {
    this.heicSupportUpdates.push(supported);
    this.capabilities = {
      ...this.capabilities,
      heicSupported: supported,
    };
  }
}

export type WorkerHandler = (
  req: WorkerEncodeRequest,
) => Promise<WorkerEncodeResponse> | WorkerEncodeResponse;

export class FakeWorkerHost implements WorkerHostPort {
  readonly requests: WorkerEncodeRequest[] = [];
  abortInFlightCount = 0;
  readonly recycleCalls: Array<WorkerRecycleReason | undefined> = [];
  readonly scheduleBatchIdleRecycleCalls: Array<number | undefined> = [];
  disposeCount = 0;
  private handler: WorkerHandler;

  constructor(handler?: WorkerHandler) {
    this.handler =
      handler ??
      ((req) => ({
        ok: true,
        bytes: buildWebpBytes({
          width: req.strategy.targetWidth ?? 400,
          height: req.strategy.targetHeight ?? 300,
          payloadPadding: 100,
        }),
        mimeType: 'image/webp',
        width: req.strategy.targetWidth ?? 400,
        height: req.strategy.targetHeight ?? 300,
        originalWidth: req.inspection.orientedWidth ?? 800,
        originalHeight: req.inspection.orientedHeight ?? 600,
        executionPath: 'worker-canvas',
      }));
  }

  setHandler(handler: WorkerHandler): void {
    this.handler = handler;
  }

  async encode(req: WorkerEncodeRequest): Promise<WorkerEncodeResponse> {
    this.requests.push(req);
    return this.handler(req);
  }

  abortInFlight(): void {
    this.abortInFlightCount += 1;
  }

  recycle(reason: WorkerRecycleReason): void {
    this.recycleCalls.push(reason);
  }

  scheduleBatchIdleRecycle(delayMs?: number): void {
    this.scheduleBatchIdleRecycleCalls.push(delayMs);
  }

  dispose(): void {
    this.disposeCount += 1;
  }
}

export type FallbackHandler = (
  req: FallbackEncodeRequest,
) => Promise<FallbackEncodeResponse> | FallbackEncodeResponse;

export class FakeFallbackEncoder implements FallbackEncoderPort {
  readonly requests: FallbackEncodeRequest[] = [];
  private handler: FallbackHandler;

  constructor(handler?: FallbackHandler) {
    this.handler =
      handler ??
      ((req) => ({
        ok: true,
        bytes: buildWebpBytes({
          width: req.strategy.targetWidth ?? 400,
          height: req.strategy.targetHeight ?? 300,
          payloadPadding: 100,
        }),
        mimeType: 'image/webp',
        width: req.strategy.targetWidth ?? 400,
        height: req.strategy.targetHeight ?? 300,
        originalWidth: req.inspection.orientedWidth ?? 800,
        originalHeight: req.inspection.orientedHeight ?? 600,
        executionPath: 'main-thread-webp',
      }));
  }

  setHandler(handler: FallbackHandler): void {
    this.handler = handler;
  }

  async encode(req: FallbackEncodeRequest): Promise<FallbackEncodeResponse> {
    this.requests.push(req);
    return this.handler(req);
  }
}

export class FakeVisibility implements VisibilityPort {
  private hidden = false;
  private readonly listeners = new Set<(hidden: boolean) => void>();

  isHidden(): boolean {
    return this.hidden;
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    for (const listener of this.listeners) {
      listener(hidden);
    }
  }

  subscribe(cb: (hidden: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}

export class FakePageLifecycle implements PageLifecyclePort {
  private readonly listeners = new Set<() => void>();

  onPageHide(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  triggerPageHide(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export class FakeLogger implements LoggerPort {
  readonly warnings: Array<{
    readonly msg: string;
    readonly meta?: Record<string, unknown>;
  }> = [];

  warn(msg: string, meta?: Record<string, unknown>): void {
    this.warnings.push({ msg, meta });
  }
}

export interface FakePortsBundle {
  readonly ports: OptimizerPorts;
  readonly clock: FakeClock;
  readonly fileReader: FakeFileSliceReader;
  readonly runtimeDetector: FakeRuntimeDetector;
  readonly workerHost: FakeWorkerHost;
  readonly fallbackEncoder: FakeFallbackEncoder;
  readonly visibility: FakeVisibility;
  readonly pageLifecycle: FakePageLifecycle;
  readonly logger: FakeLogger;
}

export function createFakePorts(
  capabilityOverrides: Partial<RuntimeCapabilities> = {},
): FakePortsBundle {
  const clock = new FakeClock();
  const fileReader = new FakeFileSliceReader();
  const runtimeDetector = new FakeRuntimeDetector(capabilityOverrides);
  const workerHost = new FakeWorkerHost();
  const fallbackEncoder = new FakeFallbackEncoder();
  const visibility = new FakeVisibility();
  const pageLifecycle = new FakePageLifecycle();
  const logger = new FakeLogger();

  return {
    ports: {
      clock,
      fileReader,
      runtimeDetector,
      workerHost,
      fallbackEncoder,
      visibility,
      pageLifecycle,
      logger,
    },
    clock,
    fileReader,
    runtimeDetector,
    workerHost,
    fallbackEncoder,
    visibility,
    pageLifecycle,
    logger,
  };
}
