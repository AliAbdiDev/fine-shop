import type {
  DeviceTier,
  FallbackReason,
  ImageInspection,
  OptimizationStrategy,
  ProgressCallback,
  WasmLoaderHook,
} from '../types';

export interface ClockPort {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}

export interface FileSliceReaderPort {
  readSlice(file: File, start: number, end: number): Promise<Uint8Array>;
}

export type PermanentCapabilityDowngradeReason =
  | 'CSP_BLOCKED'
  | 'WASM_DISABLED_LOCKDOWN';

export interface RuntimeCapabilities {
  readonly isBrowser: boolean;
  readonly deviceTier: DeviceTier;
  readonly supportsWorker: boolean;
  readonly supportsOffscreenCanvas: boolean;
  readonly supportsNativeWebpWorker: boolean | null;
  readonly supportsNativeWebpMain: boolean | null;
  readonly supportsWasm: boolean;
  readonly supportsSimd: boolean;
  readonly heicSupported: boolean | null;
  readonly isSafariOrIOS: boolean;
  readonly permanentDowngradeReason: PermanentCapabilityDowngradeReason | null;
}

export interface RuntimeDetectorPort {
  getCapabilities(): Promise<RuntimeCapabilities>;
  markPermanentDowngrade(reason: PermanentCapabilityDowngradeReason): void;
  getHeicSupport(): boolean | null;
  setHeicSupport(supported: boolean): void;
}

export interface WorkerWasmConfig {
  readonly wasmUrl: string;
  readonly wasmSimdUrl: string;
  readonly loadWasm?: WasmLoaderHook;
}

export interface WorkerEncodeRequest {
  readonly jobId: number;
  readonly file: File;
  readonly strategy: OptimizationStrategy;
  readonly inspection: ImageInspection;
  readonly wasmConfig: WorkerWasmConfig;
  readonly timeoutMs: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: ProgressCallback;
}

export type WorkerEncodeResponse =
  | {
      readonly ok: true;
      readonly bytes: Uint8Array;
      readonly mimeType: 'image/webp' | 'image/jpeg';
      readonly width: number;
      readonly height: number;
      readonly originalWidth?: number;
      readonly originalHeight?: number;
      readonly executionPath: 'worker-canvas' | 'worker-wasm';
    }
  | {
      readonly ok: false;
      readonly reason: FallbackReason;
      readonly message?: string;
      readonly isFatalCapability?: boolean;
    };

export type WorkerRecycleReason =
  | 'wasm-limit'
  | 'batch-idle'
  | 'inactivity'
  | 'pagehide'
  | 'dispose';

export interface WorkerHostPort {
  encode(req: WorkerEncodeRequest): Promise<WorkerEncodeResponse>;
  abortInFlight(): void;
  recycle(reason: WorkerRecycleReason): void;
  scheduleBatchIdleRecycle(delayMs?: number): void;
  dispose(): void;
}

export type FallbackEncodeRequest = Omit<WorkerEncodeRequest, 'wasmConfig'>;

export type FallbackEncodeResponse =
  | {
      readonly ok: true;
      readonly bytes: Uint8Array;
      readonly mimeType: 'image/webp' | 'image/jpeg';
      readonly width: number;
      readonly height: number;
      readonly originalWidth?: number;
      readonly originalHeight?: number;
      readonly executionPath: 'main-thread-webp' | 'main-thread-jpeg';
    }
  | {
      readonly ok: false;
      readonly reason: FallbackReason;
      readonly message?: string;
    };

export interface FallbackEncoderPort {
  encode(req: FallbackEncodeRequest): Promise<FallbackEncodeResponse>;
}

export interface VisibilityPort {
  isHidden(): boolean;
  subscribe(cb: (hidden: boolean) => void): () => void;
}

export interface PageLifecyclePort {
  onPageHide(cb: () => void): () => void;
}

export interface LoggerPort {
  warn(msg: string, meta?: Record<string, unknown>): void;
}

export interface OptimizerPorts {
  readonly clock: ClockPort;
  readonly fileReader: FileSliceReaderPort;
  readonly runtimeDetector: RuntimeDetectorPort;
  readonly workerHost: WorkerHostPort;
  readonly fallbackEncoder: FallbackEncoderPort;
  readonly visibility: VisibilityPort;
  readonly pageLifecycle: PageLifecyclePort;
  readonly logger: LoggerPort;
}
