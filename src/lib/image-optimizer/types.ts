import type { OptimizerPorts } from './core/ports';

export type PresetName = 'product' | 'avatar' | 'thumbnail' | 'document';

export interface PresetConfig {
  readonly maxDimension: number;
  readonly quality: number;
  readonly jpegQuality: number;
  readonly maxOutputBytes: number;
  readonly stripMetadata: boolean;
  readonly allowJpegFallback: boolean;
}

export type ImageFormat =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'gif'
  | 'bmp'
  | 'heic'
  | 'avif'
  | 'svg'
  | 'unknown';

export type ColorSpace = 'srgb' | 'display-p3' | 'unknown';

export type DeviceTier = 'low' | 'mid' | 'high';

export type WasmVariant = 'simd' | 'non-simd';

export type OptimizerStatus = 'optimized' | 'skipped' | 'fallback';

export type ExecutionPath =
  | 'worker-canvas'
  | 'worker-wasm'
  | 'main-thread-webp'
  | 'main-thread-jpeg'
  | 'passthrough';

export type SkippedReason =
  | 'ALREADY_OPTIMIZED'
  | 'ANIMATED_IMAGE'
  | 'VECTOR_SVG'
  | 'GENERATION_LOSS_GUARD'
  | 'BLOAT_GUARD';

export type FallbackReason =
  | 'RUNTIME_UNSUPPORTED'
  | 'INVALID_INPUT'
  | 'FILE_UNREADABLE'
  | 'INVALID_IMAGE'
  | 'UNSUPPORTED_FORMAT'
  | 'HEIC_UNSUPPORTED'
  | 'IMAGE_TOO_LARGE'
  | 'CSP_BLOCKED'
  | 'WASM_DISABLED_LOCKDOWN'
  | 'WORKER_FAILED'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'CIRCUIT_OPEN'
  | 'OPTIMIZER_DISPOSED'
  | 'DECODE_FAILED'
  | 'ENCODE_FAILED'
  | 'SILENT_PNG_PREVENTED';

export interface ImageInspection {
  readonly format: ImageFormat;
  readonly mimeType: string;
  readonly claimedMimeType: string;
  readonly bytesInspected: number;
  readonly fileSize: number;
  readonly width: number | null;
  readonly height: number | null;
  readonly orientedWidth: number | null;
  readonly orientedHeight: number | null;
  readonly orientation: number;
  readonly hasAlpha: boolean;
  readonly isAnimated: boolean;
  readonly isProgressive: boolean;
  readonly hasMetadata: boolean;
  readonly hasExif: boolean;
  readonly hasIcc: boolean;
  readonly hasXmp: boolean;
  readonly colorSpace: ColorSpace;
  readonly unreadable: boolean;
}

export interface StepDownDimension {
  readonly width: number;
  readonly height: number;
}

export interface DimensionLimits {
  readonly maxDecodeDimension: number;
  readonly maxDecodePixels: number;
  readonly maxAspectRatio: number;
}

export interface WebpEncodeOptions {
  readonly quality: number;
  readonly target_size: 0;
  readonly pass: 1;
  readonly lossless: 0;
  readonly method: number;
  readonly low_memory: 0 | 1;
}

export interface OptimizationStrategy {
  readonly preset: PresetName;
  readonly deviceTier: DeviceTier;
  readonly requestedMaxDimension: number;
  readonly effectiveMaxDimension: number;
  readonly targetWidth: number | null;
  readonly targetHeight: number | null;
  readonly stepDownDimensions: readonly StepDownDimension[];
  readonly quality: number;
  readonly jpegQuality: number;
  readonly stripMetadata: boolean;
  readonly allowJpegFallback: boolean;
  readonly convertToSrgb: boolean;
  readonly preferWasm: boolean;
  readonly targetMimeType: 'image/webp' | 'image/jpeg';
  readonly webpEncodeOptions: WebpEncodeOptions;
  readonly limits: DimensionLimits;
  readonly skipReason: SkippedReason | null;
  readonly fallbackReason: FallbackReason | null;
}

export interface EncodeMetrics {
  readonly originalBytes: number;
  readonly optimizedBytes: number;
  readonly bytesSaved: number;
  readonly compressionRatio: number;
  readonly originalWidth: number | null;
  readonly originalHeight: number | null;
  readonly outputWidth: number | null;
  readonly outputHeight: number | null;
  readonly durationMs: number;
  readonly executionPath: ExecutionPath;
  readonly deviceTier: DeviceTier;
  readonly metadataStripped: boolean;
  readonly usedJpegFallback: boolean;
  readonly degradedReason: FallbackReason | null;
}

export type OptimizeResult =
  | {
      readonly status: 'optimized';
      readonly file: File;
      readonly format: 'image/webp' | 'image/jpeg';
      readonly reason: null;
      readonly inspection: ImageInspection;
      readonly metrics: EncodeMetrics;
    }
  | {
      readonly status: 'skipped';
      readonly file: File;
      readonly format: string;
      readonly reason: SkippedReason;
      readonly inspection: ImageInspection;
      readonly metrics: EncodeMetrics;
    }
  | {
      readonly status: 'fallback';
      readonly file: File;
      readonly format: string;
      readonly reason: FallbackReason;
      readonly inspection: ImageInspection;
      readonly metrics: EncodeMetrics;
    };

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerSnapshot {
  readonly state: CircuitBreakerState;
  readonly consecutiveFailures: number;
  readonly openedAt: number | null;
  readonly halfOpenProbeInFlight: boolean;
  readonly breakerEpoch: number;
  readonly failureThreshold: number;
  readonly cooldownMs: number;
}

export type WasmLoaderHook = (
  variant: WasmVariant,
  defaultUrl: string,
) => Promise<ArrayBuffer | Uint8Array | WebAssembly.Module | string>;

export type ProgressCallback = (percent: number) => void;

export interface OptimizerOptions {
  readonly preset?: PresetName;
  readonly maxDimension?: number;
  readonly quality?: number;
  readonly stripMetadata?: boolean;
  readonly allowJpegFallback?: boolean;
  readonly maxInputBytes?: number;
  readonly maxDecodeDimension?: number;
  readonly maxDecodePixels?: number;
  readonly maxAspectRatio?: number;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: ProgressCallback;
  readonly wasmUrl?: string;
  readonly wasmSimdUrl?: string;
  readonly loadWasm?: WasmLoaderHook;
}

export interface BatchOptimizeOptions extends OptimizerOptions {
  readonly onItemComplete?: (
    result: OptimizeResult,
    index: number,
    total: number,
  ) => void;
  readonly onBatchProgress?: (completed: number, total: number) => void;
}

export interface OptimizerConfig {
  readonly preset?: PresetName;
  readonly timeoutMs?: number;
  readonly wasmUrl?: string;
  readonly wasmSimdUrl?: string;
  readonly loadWasm?: WasmLoaderHook;
  readonly failureThreshold?: number;
  readonly cooldownMs?: number;
  readonly ports?: Partial<OptimizerPorts>;
}

export interface SanitizedOptimizerOptions {
  readonly preset: PresetName;
  readonly maxDimension: number;
  readonly quality: number;
  readonly jpegQuality: number;
  readonly stripMetadata: boolean;
  readonly allowJpegFallback: boolean;
  readonly maxInputBytes: number;
  readonly limits: DimensionLimits;
  readonly timeoutMs: number;
  readonly wasmUrl: string;
  readonly wasmSimdUrl: string;
  readonly loadWasm?: WasmLoaderHook;
}

export interface ImageOptimizerInstance {
  optimizeImage(file: File, options?: OptimizerOptions): Promise<OptimizeResult>;
  optimizeImages(
    files: readonly File[],
    options?: BatchOptimizeOptions,
  ): Promise<OptimizeResult[]>;
  inspectImage(file: File): Promise<ImageInspection>;
  getCircuitBreakerSnapshot(): CircuitBreakerSnapshot;
  resetCircuitBreaker(): void;
  dispose(): void;
  isDisposed(): boolean;
}
