import { isNull } from '@sindresorhus/is';

import { createFallbackInspection, inspectImageBytes } from './binary-inspector';
import { CircuitBreaker } from './circuit-breaker';
import { buildOutputFilename } from './filename';
import { JobQueue } from './job-queue';
import { sanitizeOptimizerOptions } from './presets';
import {
  resolveEffectiveInputLimits,
  validateCanvasDimensions,
  validateDimensions,
  validatePreDecode,
  verifyEncodedMagicBytes,
} from './sanitize';
import { planOptimizationStrategy } from './strategy-planner';

import type {
  BatchOptimizeOptions,
  CircuitBreakerSnapshot,
  DeviceTier,
  EncodeMetrics,
  ExecutionPath,
  FallbackReason,
  ImageInspection,
  ImageOptimizerInstance,
  OptimizationStrategy,
  OptimizeResult,
  OptimizerConfig,
  OptimizerOptions,
  SkippedReason,
} from '../types';
import type {
  FallbackEncodeResponse,
  OptimizerPorts,
  WorkerEncodeResponse,
} from './ports';

type SuccessfulEncode =
  | Extract<WorkerEncodeResponse, { readonly ok: true }>
  | Extract<FallbackEncodeResponse, { readonly ok: true }>;

type QueuedEncodeOutcome =
  | {
      readonly kind: 'encoded';
      readonly encode: SuccessfulEncode;
      readonly deviceTier: DeviceTier;
      readonly degradedReason: FallbackReason | null;
    }
  | {
      readonly kind: 'fallback';
      readonly reason: FallbackReason;
      readonly deviceTier: DeviceTier;
    };

function resolvePassthroughFormat(
  file: File,
  inspection: ImageInspection,
): string {
  if (inspection.format !== 'unknown') {
    return inspection.mimeType;
  }
  return (file && typeof file.type === 'string' && file.type) || 'application/octet-stream';
}

function createOutputFile(
  bytes: Uint8Array,
  originalFile: File,
  mimeType: 'image/webp' | 'image/jpeg',
): File {
  const ext = mimeType === 'image/jpeg' ? 'jpg' : 'webp';
  const name = buildOutputFilename(originalFile.name, ext);
  return new File([new Uint8Array(bytes)], name, {
    type: mimeType,
    lastModified: originalFile.lastModified,
  });
}

function buildPassthroughMetrics(params: {
  readonly file: File;
  readonly inspection: ImageInspection;
  readonly durationMs: number;
  readonly deviceTier: DeviceTier;
  readonly executionPath: ExecutionPath;
  readonly degradedReason: FallbackReason | null;
  readonly usedJpegFallback?: boolean;
  readonly originalWidth?: number | null;
  readonly originalHeight?: number | null;
}): EncodeMetrics {
  const origW =
    params.originalWidth ??
    params.inspection.orientedWidth ??
    params.inspection.width;
  const origH =
    params.originalHeight ??
    params.inspection.orientedHeight ??
    params.inspection.height;

  const safeSize =
    params.file &&
    typeof params.file.size === 'number' &&
    Number.isFinite(params.file.size)
      ? params.file.size
      : 0;

  return {
    originalBytes: safeSize,
    optimizedBytes: safeSize,
    bytesSaved: 0,
    compressionRatio: 1,
    originalWidth: origW,
    originalHeight: origH,
    outputWidth: origW,
    outputHeight: origH,
    durationMs: params.durationMs,
    executionPath: params.executionPath,
    deviceTier: params.deviceTier,
    metadataStripped: false,
    usedJpegFallback: params.usedJpegFallback ?? false,
    degradedReason: params.degradedReason,
  };
}

function makeFallbackResult(params: {
  readonly file: File;
  readonly inspection: ImageInspection;
  readonly reason: FallbackReason;
  readonly durationMs: number;
  readonly deviceTier: DeviceTier;
}): OptimizeResult {
  return {
    status: 'fallback',
    file: params.file,
    format: resolvePassthroughFormat(params.file, params.inspection),
    reason: params.reason,
    inspection: params.inspection,
    metrics: buildPassthroughMetrics({
      file: params.file,
      inspection: params.inspection,
      durationMs: params.durationMs,
      deviceTier: params.deviceTier,
      executionPath: 'passthrough',
      degradedReason: params.reason,
    }),
  };
}

function makeSkippedResult(params: {
  readonly file: File;
  readonly inspection: ImageInspection;
  readonly reason: SkippedReason;
  readonly durationMs: number;
  readonly deviceTier: DeviceTier;
  readonly executionPath?: ExecutionPath;
  readonly usedJpegFallback?: boolean;
  readonly originalWidth?: number | null;
  readonly originalHeight?: number | null;
}): OptimizeResult {
  return {
    status: 'skipped',
    file: params.file,
    format: resolvePassthroughFormat(params.file, params.inspection),
    reason: params.reason,
    inspection: params.inspection,
    metrics: buildPassthroughMetrics({
      file: params.file,
      inspection: params.inspection,
      durationMs: params.durationMs,
      deviceTier: params.deviceTier,
      executionPath: params.executionPath ?? 'passthrough',
      degradedReason: null,
      usedJpegFallback: params.usedJpegFallback,
      originalWidth: params.originalWidth,
      originalHeight: params.originalHeight,
    }),
  };
}

function isValidFileInput(value: unknown): value is File {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as File).slice === 'function' &&
    typeof (value as File).size === 'number' &&
    Number.isFinite((value as File).size) &&
    (value as File).size >= 0
  );
}

const NON_FALLBACK_WORKER_REASONS = new Set<FallbackReason>([
  'ABORTED',
  'OPTIMIZER_DISPOSED',
  'INVALID_INPUT',
  'FILE_UNREADABLE',
  'INVALID_IMAGE',
  'IMAGE_TOO_LARGE',
]);

export function createOptimizerEngine(
  ports: OptimizerPorts,
  config?: OptimizerConfig,
): ImageOptimizerInstance {
  let jobIdCounter = 0;

  const breaker = new CircuitBreaker({
    clock: ports.clock,
    failureThreshold: config?.failureThreshold,
    cooldownMs: config?.cooldownMs,
    onPermanentCapabilityDowngrade: (reason) => {
      ports.runtimeDetector.markPermanentDowngrade(reason);
    },
  });

  const jobQueue = new JobQueue({
    onDispose: () => {
      ports.workerHost.dispose();
    },
  });

  const inspectImage = async (file: File): Promise<ImageInspection> => {
    try {
      return await inspectImageBytes(file, ports.fileReader);
    } catch {
      return createFallbackInspection(file, true);
    }
  };

  const executeMainThreadFallback = async (params: {
    readonly jobId: number;
    readonly file: File;
    readonly strategy: OptimizationStrategy;
    readonly inspection: ImageInspection;
    readonly timeoutMs: number;
    readonly signal: AbortSignal;
    readonly reportProgress: (percent: number) => void;
    readonly initialDegradedReason: FallbackReason;
    readonly supportsNativeWebpMain: boolean | null;
    readonly deviceTier: DeviceTier;
  }): Promise<QueuedEncodeOutcome> => {
    const {
      jobId,
      file,
      strategy,
      inspection,
      timeoutMs,
      signal,
      reportProgress,
      initialDegradedReason,
      supportsNativeWebpMain,
      deviceTier,
    } = params;

    if (signal.aborted) {
      return {
        kind: 'fallback',
        reason: jobQueue.isDisposed() ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
        deviceTier,
      };
    }

    const webpAlreadySilentPng =
      initialDegradedReason === 'SILENT_PNG_PREVENTED' ||
      supportsNativeWebpMain === false;

    const canTryJpeg = strategy.allowJpegFallback && !inspection.hasAlpha;

    let activeStrategy = strategy;
    let degradedReason = initialDegradedReason;

    if (webpAlreadySilentPng && strategy.targetMimeType === 'image/webp') {
      if (!canTryJpeg) {
        return {
          kind: 'fallback',
          reason: 'SILENT_PNG_PREVENTED',
          deviceTier,
        };
      }
      activeStrategy = {
        ...strategy,
        targetMimeType: 'image/jpeg',
      };
    }

    const firstAttempt = await ports.fallbackEncoder.encode({
      jobId,
      file,
      strategy: activeStrategy,
      inspection,
      timeoutMs,
      signal,
      onProgress: reportProgress,
    });

    if (signal.aborted) {
      return {
        kind: 'fallback',
        reason: jobQueue.isDisposed() ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
        deviceTier,
      };
    }

    if (firstAttempt.ok) {
      if (verifyEncodedMagicBytes(firstAttempt.bytes, firstAttempt.mimeType)) {
        if (inspection.format === 'heic') {
          ports.runtimeDetector.setHeicSupport(true);
        }
        return {
          kind: 'encoded',
          encode: firstAttempt,
          deviceTier,
          degradedReason,
        };
      }

      // Native canvas silently produced PNG instead of WebP.
      if (activeStrategy.targetMimeType === 'image/webp' && canTryJpeg) {
        degradedReason =
          degradedReason === 'RUNTIME_UNSUPPORTED'
            ? 'SILENT_PNG_PREVENTED'
            : degradedReason;

        const jpegRetry = await ports.fallbackEncoder.encode({
          jobId,
          file,
          strategy: { ...strategy, targetMimeType: 'image/jpeg' },
          inspection,
          timeoutMs,
          signal,
          onProgress: reportProgress,
        });

        if (signal.aborted) {
          return {
            kind: 'fallback',
            reason: jobQueue.isDisposed() ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
            deviceTier,
          };
        }

        if (
          jpegRetry.ok &&
          verifyEncodedMagicBytes(jpegRetry.bytes, jpegRetry.mimeType)
        ) {
          if (inspection.format === 'heic') {
            ports.runtimeDetector.setHeicSupport(true);
          }
          return {
            kind: 'encoded',
            encode: jpegRetry,
            deviceTier,
            degradedReason,
          };
        }
      }

      return {
        kind: 'fallback',
        reason: 'SILENT_PNG_PREVENTED',
        deviceTier,
      };
    }

    if (firstAttempt.reason === 'HEIC_UNSUPPORTED' && inspection.format === 'heic') {
      ports.runtimeDetector.setHeicSupport(false);
      return {
        kind: 'fallback',
        reason: 'HEIC_UNSUPPORTED',
        deviceTier,
      };
    }

    if (
      firstAttempt.reason === 'SILENT_PNG_PREVENTED' &&
      activeStrategy.targetMimeType === 'image/webp' &&
      canTryJpeg
    ) {
      const jpegRetry = await ports.fallbackEncoder.encode({
        jobId,
        file,
        strategy: { ...strategy, targetMimeType: 'image/jpeg' },
        inspection,
        timeoutMs,
        signal,
        onProgress: reportProgress,
      });

      if (signal.aborted) {
        return {
          kind: 'fallback',
          reason: jobQueue.isDisposed() ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
          deviceTier,
        };
      }

      if (
        jpegRetry.ok &&
        verifyEncodedMagicBytes(jpegRetry.bytes, jpegRetry.mimeType)
      ) {
        if (inspection.format === 'heic') {
          ports.runtimeDetector.setHeicSupport(true);
        }
        return {
          kind: 'encoded',
          encode: jpegRetry,
          deviceTier,
          degradedReason,
        };
      }

      return {
        kind: 'fallback',
        reason: jpegRetry.ok ? 'SILENT_PNG_PREVENTED' : jpegRetry.reason,
        deviceTier,
      };
    }

    return {
      kind: 'fallback',
      reason: firstAttempt.reason,
      deviceTier,
    };
  };

  const optimizeImage = async (
    file: File,
    options?: OptimizerOptions,
  ): Promise<OptimizeResult> => {
    const startMs = ports.clock.now();
    const sanitized = sanitizeOptimizerOptions(options, config);
    const elapsedMs = () => Math.max(0, ports.clock.now() - startMs);

    try {
      if (jobQueue.isDisposed()) {
        return makeFallbackResult({
          file,
          inspection: createFallbackInspection(file, false),
          reason: 'OPTIMIZER_DISPOSED',
          durationMs: elapsedMs(),
          deviceTier: 'mid',
        });
      }

      if (options?.signal?.aborted) {
        return makeFallbackResult({
          file,
          inspection: createFallbackInspection(file, false),
          reason: 'ABORTED',
          durationMs: elapsedMs(),
          deviceTier: 'mid',
        });
      }

      if (!isValidFileInput(file)) {
        return makeFallbackResult({
          file,
          inspection: createFallbackInspection(undefined, false),
          reason: 'INVALID_INPUT',
          durationMs: elapsedMs(),
          deviceTier: 'mid',
        });
      }

      const initialCaps = await ports.runtimeDetector.getCapabilities();

      if (!initialCaps.isBrowser) {
        return makeFallbackResult({
          file,
          inspection: createFallbackInspection(file, false),
          reason: 'RUNTIME_UNSUPPORTED',
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      // Fast pre-read guards avoid slicing oversized or empty files.
      if (file.size === 0) {
        return makeFallbackResult({
          file,
          inspection: createFallbackInspection(file, false),
          reason: 'INVALID_IMAGE',
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      if (file.size > sanitized.maxInputBytes) {
        return makeFallbackResult({
          file,
          inspection: createFallbackInspection(file, false),
          reason: 'IMAGE_TOO_LARGE',
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      const effectiveInputLimits = resolveEffectiveInputLimits(
        sanitized.limits,
        initialCaps.deviceTier,
      );

      const inspection = await inspectImage(file);
      const preCheck = validatePreDecode(
        file,
        inspection,
        sanitized,
        effectiveInputLimits,
      );

      if (!preCheck.ok) {
        if (preCheck.outcome === 'skipped') {
          return makeSkippedResult({
            file,
            inspection,
            reason: preCheck.reason,
            durationMs: elapsedMs(),
            deviceTier: initialCaps.deviceTier,
          });
        }
        return makeFallbackResult({
          file,
          inspection,
          reason: preCheck.reason,
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      if (
        inspection.format === 'heic' &&
        initialCaps.heicSupported === false
      ) {
        return makeFallbackResult({
          file,
          inspection,
          reason: 'HEIC_UNSUPPORTED',
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      const strategy = planOptimizationStrategy({
        file,
        inspection,
        options: sanitized,
        capabilities: initialCaps,
      });

      if (!isNull(strategy.skipReason)) {
        return makeSkippedResult({
          file,
          inspection,
          reason: strategy.skipReason,
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      if (!isNull(strategy.fallbackReason)) {
        return makeFallbackResult({
          file,
          inspection,
          reason: strategy.fallbackReason,
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      let activeProbeEpoch: number | null = null;

      const queuedResult = await jobQueue.enqueue<QueuedEncodeOutcome>({
        signal: options?.signal,
        onProgress: options?.onProgress,
        onAbortInFlight: () => {
          if (!isNull(activeProbeEpoch)) {
            const epochToRelease = activeProbeEpoch;
            activeProbeEpoch = null;
            breaker.releaseProbe(epochToRelease);
          }
          ports.workerHost.abortInFlight();
        },
        run: async ({ signal, reportProgress }) => {
          const caps = await ports.runtimeDetector.getCapabilities();
          const deviceTier = caps.deviceTier;

          if (signal.aborted) {
            return {
              kind: 'fallback',
              reason: jobQueue.isDisposed() ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
              deviceTier,
            };
          }

          if (
            inspection.format === 'heic' &&
            caps.heicSupported === false
          ) {
            return {
              kind: 'fallback',
              reason: 'HEIC_UNSUPPORTED',
              deviceTier,
            };
          }

          const currentStrategy = planOptimizationStrategy({
            file,
            inspection,
            options: sanitized,
            capabilities: caps,
          });

          const jobId = ++jobIdCounter;
          let fallbackTriggerReason: FallbackReason;

          const canAttemptWorker =
            caps.supportsWorker && isNull(caps.permanentDowngradeReason);

          if (canAttemptWorker) {
            const attempt = breaker.canAttempt();
            if (attempt.allowed) {
              activeProbeEpoch = attempt.breakerEpoch;
              try {
                const workerRes = await ports.workerHost.encode({
                  jobId,
                  file,
                  strategy: currentStrategy,
                  inspection,
                  wasmConfig: {
                    wasmUrl: sanitized.wasmUrl,
                    wasmSimdUrl: sanitized.wasmSimdUrl,
                    loadWasm: sanitized.loadWasm,
                  },
                  timeoutMs: sanitized.timeoutMs,
                  signal,
                  onProgress: reportProgress,
                });

                if (signal.aborted) {
                  return {
                    kind: 'fallback',
                    reason: jobQueue.isDisposed()
                      ? 'OPTIMIZER_DISPOSED'
                      : 'ABORTED',
                    deviceTier,
                  };
                }

                if (workerRes.ok) {
                  if (
                    verifyEncodedMagicBytes(workerRes.bytes, workerRes.mimeType)
                  ) {
                    activeProbeEpoch = null;
                    breaker.recordSuccess(attempt.breakerEpoch);
                    if (inspection.format === 'heic') {
                      ports.runtimeDetector.setHeicSupport(true);
                    }
                    return {
                      kind: 'encoded',
                      encode: workerRes,
                      deviceTier,
                      degradedReason: null,
                    };
                  }

                  fallbackTriggerReason = 'SILENT_PNG_PREVENTED';
                } else {
                  if (
                    workerRes.reason === 'HEIC_UNSUPPORTED' &&
                    inspection.format === 'heic'
                  ) {
                    ports.runtimeDetector.setHeicSupport(false);
                    return {
                      kind: 'fallback',
                      reason: 'HEIC_UNSUPPORTED',
                      deviceTier,
                    };
                  }

                  if (NON_FALLBACK_WORKER_REASONS.has(workerRes.reason)) {
                    return {
                      kind: 'fallback',
                      reason: workerRes.reason,
                      deviceTier,
                    };
                  }

                  activeProbeEpoch = null;
                  breaker.recordFailure(
                    workerRes.reason,
                    attempt.breakerEpoch,
                  );
                  fallbackTriggerReason = workerRes.reason;
                }
              } catch (err) {
                if (signal.aborted) {
                  return {
                    kind: 'fallback',
                    reason: jobQueue.isDisposed()
                      ? 'OPTIMIZER_DISPOSED'
                      : 'ABORTED',
                    deviceTier,
                  };
                }
                ports.logger.warn('Worker host threw unexpectedly', {
                  error: err instanceof Error ? err.message : String(err),
                });
                activeProbeEpoch = null;
                breaker.recordFailure('WORKER_FAILED', attempt.breakerEpoch);
                fallbackTriggerReason = 'WORKER_FAILED';
              } finally {
                if (!isNull(activeProbeEpoch)) {
                  const epochToRelease = activeProbeEpoch;
                  activeProbeEpoch = null;
                  breaker.releaseProbe(epochToRelease);
                }
              }
            } else {
              fallbackTriggerReason = attempt.reason;
            }
          } else {
            fallbackTriggerReason =
              caps.permanentDowngradeReason ?? 'RUNTIME_UNSUPPORTED';
          }

          return executeMainThreadFallback({
            jobId,
            file,
            strategy: currentStrategy,
            inspection,
            timeoutMs: sanitized.timeoutMs,
            signal,
            reportProgress,
            initialDegradedReason: fallbackTriggerReason,
            supportsNativeWebpMain: caps.supportsNativeWebpMain,
            deviceTier,
          });
        },
      });

      if (queuedResult.aborted) {
        return makeFallbackResult({
          file,
          inspection,
          reason: queuedResult.reason,
          durationMs: elapsedMs(),
          deviceTier: initialCaps.deviceTier,
        });
      }

      const outcome = queuedResult.value;
      if (outcome.kind === 'fallback') {
        return makeFallbackResult({
          file,
          inspection,
          reason: outcome.reason,
          durationMs: elapsedMs(),
          deviceTier: outcome.deviceTier,
        });
      }

      const { encode, deviceTier, degradedReason } = outcome;
      const resolvedOrigWidth =
        inspection.orientedWidth ??
        inspection.width ??
        encode.originalWidth ??
        null;
      const resolvedOrigHeight =
        inspection.orientedHeight ??
        inspection.height ??
        encode.originalHeight ??
        null;

      // Post-encode output canvas check (Safari 16MP / low-tier 4MP / 4096px edge).
      const outDimCheck = validateCanvasDimensions(
        encode.width,
        encode.height,
        deviceTier,
      );
      if (!outDimCheck.ok) {
        return makeFallbackResult({
          file,
          inspection,
          reason: outDimCheck.reason,
          durationMs: elapsedMs(),
          deviceTier,
        });
      }

      // Post-decode input limit check (tier-aware 50MP / 24MP low ceiling).
      if (!isNull(resolvedOrigWidth) && !isNull(resolvedOrigHeight)) {
        const finalInputLimits = resolveEffectiveInputLimits(
          sanitized.limits,
          deviceTier,
        );
        const origDimCheck = validateDimensions(
          resolvedOrigWidth,
          resolvedOrigHeight,
          finalInputLimits,
        );
        if (!origDimCheck.ok) {
          return makeFallbackResult({
            file,
            inspection,
            reason: origDimCheck.reason,
            durationMs: elapsedMs(),
            deviceTier,
          });
        }
      }

      const usedJpegFallback = encode.mimeType === 'image/jpeg';

      // Post-encode bloat guard: return original file untouched if not smaller.
      if (encode.bytes.byteLength >= file.size) {
        return makeSkippedResult({
          file,
          inspection,
          reason: 'BLOAT_GUARD',
          durationMs: elapsedMs(),
          deviceTier,
          executionPath: encode.executionPath,
          usedJpegFallback,
          originalWidth: resolvedOrigWidth,
          originalHeight: resolvedOrigHeight,
        });
      }

      const outputFile = createOutputFile(encode.bytes, file, encode.mimeType);
      const bytesSaved = Math.max(0, file.size - outputFile.size);
      const compressionRatio =
        file.size > 0 ? outputFile.size / file.size : 1;

      return {
        status: 'optimized',
        file: outputFile,
        format: encode.mimeType,
        reason: null,
        inspection,
        metrics: {
          originalBytes: file.size,
          optimizedBytes: outputFile.size,
          bytesSaved,
          compressionRatio,
          originalWidth: resolvedOrigWidth,
          originalHeight: resolvedOrigHeight,
          outputWidth: encode.width,
          outputHeight: encode.height,
          durationMs: elapsedMs(),
          executionPath: encode.executionPath,
          deviceTier,
          metadataStripped: true,
          usedJpegFallback,
          degradedReason,
        },
      };
    } catch (err) {
      ports.logger.warn('Unexpected optimizer engine error', {
        error: err instanceof Error ? err.message : String(err),
      });
      return makeFallbackResult({
        file,
        inspection: createFallbackInspection(file, false),
        reason: 'ENCODE_FAILED',
        durationMs: elapsedMs(),
        deviceTier: 'mid',
      });
    }
  };

  const optimizeImages = async (
    files: readonly File[],
    options?: BatchOptimizeOptions,
  ): Promise<OptimizeResult[]> => {
    const results: OptimizeResult[] = [];
    const total = files.length;

    try {
      for (let i = 0; i < total; i++) {
        const currentFile = files[i];
        if (!currentFile) {
          continue;
        }
        const result = await optimizeImage(currentFile, options);
        results.push(result);

        try {
          options?.onItemComplete?.(result, i, total);
        } catch {
          // Isolate batch item callback errors.
        }

        try {
          options?.onBatchProgress?.(i + 1, total);
        } catch {
          // Isolate batch progress callback errors.
        }
      }
      return results;
    } finally {
      if (!jobQueue.isDisposed()) {
        try {
          ports.workerHost.scheduleBatchIdleRecycle();
        } catch {
          // Never reject on idle recycle scheduling.
        }
      }
    }
  };

  return {
    optimizeImage,
    optimizeImages,
    inspectImage,
    getCircuitBreakerSnapshot: (): CircuitBreakerSnapshot =>
      breaker.getSnapshot(),
    resetCircuitBreaker: (): void => {
      breaker.reset();
    },
    dispose: (): void => {
      jobQueue.dispose();
    },
    isDisposed: (): boolean => jobQueue.isDisposed(),
  };
}
