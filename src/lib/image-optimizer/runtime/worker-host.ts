import { isError, isFunction, isString } from '@sindresorhus/is';

import { detectWasmSimdSupport } from './device-tier';
import { classifyWasmError } from './wasm-loader';

import type {
  ClockPort,
  LoggerPort,
  PageLifecyclePort,
  VisibilityPort,
  WorkerEncodeRequest,
  WorkerEncodeResponse,
  WorkerHostPort,
  WorkerRecycleReason,
} from '../core/ports';
import type { WasmLoaderHook, WasmVariant } from '../types';
import type {
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from './optimizer.worker';
import type { ResolvedWasmPayload } from './wasm-loader';

const WASM_RECYCLE_JOB_LIMIT = 15;
const DEFAULT_BATCH_IDLE_RECYCLE_MS = 2_000;
const INACTIVITY_RECYCLE_MS = 30_000;
const LOAD_WASM_TIMEOUT_MS = 10_000;
const FOREGROUND_RESUME_GRACE_MS = 1_500;

export interface WorkerHostDeps {
  readonly clock: ClockPort;
  readonly visibility: VisibilityPort;
  readonly pageLifecycle: PageLifecyclePort;
  readonly logger: LoggerPort;
}

type CachedLoadWasmEntry =
  | { readonly kind: 'module'; readonly module: WebAssembly.Module }
  | { readonly kind: 'bytes'; readonly bytes: Uint8Array }
  | { readonly kind: 'url'; readonly url: string };

type LoadWasmResolution =
  | { readonly ok: true; readonly entry: CachedLoadWasmEntry }
  | {
      readonly ok: false;
      readonly reason: 'CSP_BLOCKED' | 'WASM_DISABLED_LOCKDOWN' | 'WORKER_FAILED';
      readonly isFatalCapability: boolean;
      readonly message: string;
    };

interface ActiveWorkerJob {
  readonly jobId: number;
  readonly epoch: number;
  readonly onProgress?: (percent: number) => void;
  readonly settle: (response: WorkerEncodeResponse) => void;
  settled: boolean;
}

function resolveMainThreadUrl(rawUrl: string): string {
  if (
    typeof window !== 'undefined' &&
    window.location &&
    isString(window.location.origin) &&
    window.location.origin !== 'null'
  ) {
    try {
      return new URL(rawUrl, window.location.origin).href;
    } catch {
      return rawUrl;
    }
  }
  return rawUrl;
}

function isWebAssemblyAvailable(): boolean {
  return (
    typeof WebAssembly === 'object' &&
    isFunction(WebAssembly.compile) &&
    isFunction(WebAssembly.instantiate)
  );
}

function isWebAssemblyModule(value: unknown): value is WebAssembly.Module {
  return (
    typeof WebAssembly === 'object' &&
    isFunction(WebAssembly.Module) &&
    value instanceof WebAssembly.Module
  );
}

function isCspError(error: unknown): boolean {
  const classified = classifyWasmError(error);
  return classified.reason === 'CSP_BLOCKED';
}

export function createWorkerHost(deps: WorkerHostDeps): WorkerHostPort {
  const { clock, visibility, pageLifecycle, logger } = deps;

  let worker: Worker | null = null;
  let currentEpoch = 0;
  let wasmJobsOnCurrentWorker = 0;
  let disposed = false;

  let activeJob: ActiveWorkerJob | null = null;
  let activeCleanup: (() => void) | null = null;
  let inactivityTimerId: unknown = null;
  let batchIdleTimerId: unknown = null;

  // Main-thread loadWasm dedup & non-detached cache across worker recycles.
  const loadWasmCache = new WeakMap<
    WasmLoaderHook,
    Map<string, Promise<LoadWasmResolution>>
  >();

  const clearInactivityTimer = (): void => {
    if (inactivityTimerId !== null) {
      clock.clearTimeout(inactivityTimerId);
      inactivityTimerId = null;
    }
  };

  const clearBatchIdleTimer = (): void => {
    if (batchIdleTimerId !== null) {
      clock.clearTimeout(batchIdleTimerId);
      batchIdleTimerId = null;
    }
  };

  const terminateWorker = (): void => {
    if (worker) {
      try {
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        worker.terminate();
      } catch {
        // Ignore termination errors.
      }
      worker = null;
    }
    wasmJobsOnCurrentWorker = 0;
    currentEpoch += 1;
  };

  const settleActiveJob = (response: WorkerEncodeResponse): void => {
    const job = activeJob;
    if (!job || job.settled) {
      return;
    }
    job.settled = true;
    activeJob = null;

    if (activeCleanup) {
      try {
        activeCleanup();
      } catch {
        // Ignore cleanup errors.
      }
      activeCleanup = null;
    }

    job.settle(response);
  };

  const scheduleInactivityRecycle = (): void => {
    clearInactivityTimer();
    if (disposed || !worker || activeJob) {
      return;
    }
    inactivityTimerId = clock.setTimeout(() => {
      inactivityTimerId = null;
      if (!disposed && !activeJob && worker) {
        recycle('inactivity');
      }
    }, INACTIVITY_RECYCLE_MS);
  };

  const recycle = (_reason: WorkerRecycleReason): void => {
    clearInactivityTimer();
    clearBatchIdleTimer();
    if (activeJob) {
      settleActiveJob({
        ok: false,
        reason: disposed ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
        message: `Worker recycled (${_reason})`,
      });
    }
    terminateWorker();
  };

  const unsubscribePageHide = pageLifecycle.onPageHide(() => {
    if (disposed) {
      return;
    }
    if (activeJob) {
      settleActiveJob({
        ok: false,
        reason: 'ABORTED',
        message: 'Recycled on pagehide',
      });
      terminateWorker();
      return;
    }
    if (worker) {
      recycle('pagehide');
    }
  });

  const invokeLoadWasmWithTimeout = async (
    hook: WasmLoaderHook,
    variant: WasmVariant,
    defaultUrl: string,
  ): Promise<ArrayBuffer | Uint8Array | WebAssembly.Module | string> => {
    return new Promise((resolve, reject) => {
      let finished = false;
      const timerId = clock.setTimeout(() => {
        if (!finished) {
          finished = true;
          reject(new Error('loadWasm hook timed out'));
        }
      }, LOAD_WASM_TIMEOUT_MS);

      Promise.resolve()
        .then(() => hook(variant, defaultUrl))
        .then(
          (val) => {
            if (!finished) {
              finished = true;
              clock.clearTimeout(timerId);
              resolve(val);
            }
          },
          (err) => {
            if (!finished) {
              finished = true;
              clock.clearTimeout(timerId);
              reject(err);
            }
          },
        );
    });
  };

  const resolveLoadWasmOnMainThread = async (
    hook: WasmLoaderHook,
    variant: WasmVariant,
    defaultUrl: string,
  ): Promise<LoadWasmResolution> => {
    if (!isWebAssemblyAvailable()) {
      return {
        ok: false,
        reason: 'WASM_DISABLED_LOCKDOWN',
        isFatalCapability: true,
        message: 'WebAssembly is disabled in this runtime',
      };
    }

    let hookMap = loadWasmCache.get(hook);
    if (!hookMap) {
      hookMap = new Map();
      loadWasmCache.set(hook, hookMap);
    }

    const cacheKey = `${variant}:${defaultUrl}`;
    const existing = hookMap.get(cacheKey);
    if (existing) {
      return existing;
    }

    const promise = (async (): Promise<LoadWasmResolution> => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await invokeLoadWasmWithTimeout(
            hook,
            variant,
            defaultUrl,
          );

          if (result instanceof Uint8Array) {
            // Copy into an owned Uint8Array so host cache is never detached.
            return {
              ok: true,
              entry: { kind: 'bytes', bytes: result.slice() },
            };
          }

          if (result instanceof ArrayBuffer) {
            return {
              ok: true,
              entry: { kind: 'bytes', bytes: new Uint8Array(result).slice() },
            };
          }

          if (isString(result)) {
            return {
              ok: true,
              entry: { kind: 'url', url: resolveMainThreadUrl(result) },
            };
          }

          if (isWebAssemblyModule(result)) {
            return {
              ok: true,
              entry: { kind: 'module', module: result },
            };
          }

          return {
            ok: false,
            reason: 'WORKER_FAILED',
            isFatalCapability: false,
            message: 'loadWasm returned an unsupported value type',
          };
        } catch (error) {
          if (isCspError(error)) {
            return {
              ok: false,
              reason: 'CSP_BLOCKED',
              isFatalCapability: true,
              message: isError(error)
                ? error.message
                : 'loadWasm blocked by CSP',
            };
          }
          if (attempt === 1) {
            return {
              ok: false,
              reason: 'WORKER_FAILED',
              isFatalCapability: false,
              message: isError(error)
                ? error.message
                : 'loadWasm failed after retry',
            };
          }
        }
      }

      return {
        ok: false,
        reason: 'WORKER_FAILED',
        isFatalCapability: false,
        message: 'loadWasm failed',
      };
    })();

    hookMap.set(cacheKey, promise);
    const resolved = await promise;
    if (!resolved.ok && hookMap.get(cacheKey) === promise) {
      // Do not cache transient failures across future calls.
      hookMap.delete(cacheKey);
    }
    return resolved;
  };

  const ensureWorkerInstance = ():
    | { readonly ok: true; readonly instance: Worker }
    | {
        readonly ok: false;
        readonly reason: 'CSP_BLOCKED' | 'WORKER_FAILED';
        readonly isFatalCapability: boolean;
        readonly message: string;
      } => {
    if (worker) {
      return { ok: true, instance: worker };
    }

    try {
      // Static Worker expression required by Next.js / Turbopack / Vite bundlers.
      const created = new Worker(
        new URL('./optimizer.worker.ts', import.meta.url),
        { type: 'module' },
      );

      created.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
        const msg = event.data;
        if (!msg || !activeJob) {
          return;
        }
        // Monotonic { epoch, jobId } filtering drops stale messages from terminated workers.
        if (msg.epoch !== currentEpoch || msg.jobId !== activeJob.jobId) {
          return;
        }

        if (msg.type === 'progress') {
          try {
            activeJob.onProgress?.(msg.percent);
          } catch {
            // Isolate progress listener errors.
          }
          return;
        }

        if (msg.type === 'fatal-error') {
          settleActiveJob({
            ok: false,
            reason: 'WORKER_FAILED',
            message: msg.message,
          });
          terminateWorker();
          return;
        }

        if (msg.type === 'result') {
          const response = msg.response;
          if (response.ok && response.executionPath === 'worker-wasm') {
            wasmJobsOnCurrentWorker += 1;
          }
          settleActiveJob(response);

          if (!disposed) {
            if (wasmJobsOnCurrentWorker >= WASM_RECYCLE_JOB_LIMIT) {
              recycle('wasm-limit');
            } else {
              scheduleInactivityRecycle();
            }
          }
        }
      };

      created.onerror = (event: ErrorEvent) => {
        const message = event.message || 'Worker runtime error';
        logger.warn('Optimizer worker error event', { message });
        settleActiveJob({
          ok: false,
          reason: 'WORKER_FAILED',
          message,
        });
        terminateWorker();
      };

      created.onmessageerror = () => {
        logger.warn('Optimizer worker messageerror event');
        settleActiveJob({
          ok: false,
          reason: 'WORKER_FAILED',
          message: 'Worker message deserialization error',
        });
        terminateWorker();
      };

      worker = created;
      wasmJobsOnCurrentWorker = 0;
      return { ok: true, instance: created };
    } catch (error) {
      const csp = isCspError(error);
      return {
        ok: false,
        reason: csp ? 'CSP_BLOCKED' : 'WORKER_FAILED',
        isFatalCapability: csp,
        message:
          error instanceof Error ? error.message : 'Failed to create Worker',
      };
    }
  };

  return {
    async encode(req: WorkerEncodeRequest): Promise<WorkerEncodeResponse> {
      if (disposed) {
        return { ok: false, reason: 'OPTIMIZER_DISPOSED' };
      }

      if (req.signal?.aborted) {
        return { ok: false, reason: 'ABORTED' };
      }

      clearInactivityTimer();
      clearBatchIdleTimer();

      const wasmUrl = resolveMainThreadUrl(req.wasmConfig.wasmUrl);
      const wasmSimdUrl = resolveMainThreadUrl(req.wasmConfig.wasmSimdUrl);
      const simdSupported = detectWasmSimdSupport();
      const variant: WasmVariant = simdSupported ? 'simd' : 'non-simd';

      let resolvedWasm: ResolvedWasmPayload = {
        wasmUrl,
        wasmSimdUrl,
      };
      const transferList: Transferable[] = [];

      // Eagerly preload loadWasm only when WASM encoding is actually selected.
      if (req.wasmConfig.loadWasm && req.strategy.preferWasm) {
        const defaultUrl = variant === 'simd' ? wasmSimdUrl : wasmUrl;
        const hookRes = await resolveLoadWasmOnMainThread(
          req.wasmConfig.loadWasm,
          variant,
          defaultUrl,
        );

        if (disposed) {
          return { ok: false, reason: 'OPTIMIZER_DISPOSED' };
        }
        if (req.signal?.aborted) {
          return { ok: false, reason: 'ABORTED' };
        }

        if (!hookRes.ok) {
          return {
            ok: false,
            reason: hookRes.reason,
            isFatalCapability: hookRes.isFatalCapability,
            message: hookRes.message,
          };
        }

        if (hookRes.entry.kind === 'module') {
          resolvedWasm = {
            wasmUrl,
            wasmSimdUrl,
            preloadedVariant: variant,
            preloadedModule: hookRes.entry.module,
          };
        } else if (hookRes.entry.kind === 'bytes') {
          // Transfer a fresh slice so the cached Uint8Array remains non-detached across recycles.
          const copyBuffer = hookRes.entry.bytes.slice().buffer;
          resolvedWasm = {
            wasmUrl,
            wasmSimdUrl,
            preloadedVariant: variant,
            preloadedBytes: copyBuffer,
          };
          transferList.push(copyBuffer);
        } else {
          resolvedWasm = {
            wasmUrl,
            wasmSimdUrl,
            preloadedVariant: variant,
            preloadedUrl: hookRes.entry.url,
          };
        }
      }

      const workerCheck = ensureWorkerInstance();
      if (!workerCheck.ok) {
        return {
          ok: false,
          reason: workerCheck.reason,
          isFatalCapability: workerCheck.isFatalCapability,
          message: workerCheck.message,
        };
      }

      const workerInstance = workerCheck.instance;
      const epoch = currentEpoch;

      return new Promise<WorkerEncodeResponse>((resolve) => {
        let watchdogTimerId: unknown = null;
        let remainingMs = Math.max(1, req.timeoutMs);
        let lastForegroundStart: number | null = null;
        let pausedFromForeground = false;

        const clearWatchdog = (): void => {
          if (watchdogTimerId !== null) {
            clock.clearTimeout(watchdogTimerId);
            watchdogTimerId = null;
          }
        };

        const onWatchdogTimeout = (): void => {
          clearWatchdog();
          settleActiveJob({
            ok: false,
            reason: 'TIMEOUT',
            message: `Worker encode timed out after ${req.timeoutMs}ms`,
          });
          terminateWorker();
        };

        const startForegroundWatchdog = (): void => {
          if (lastForegroundStart !== null) {
            return;
          }
          if (pausedFromForeground) {
            remainingMs = Math.max(remainingMs, FOREGROUND_RESUME_GRACE_MS);
            pausedFromForeground = false;
          }
          if (remainingMs <= 0) {
            onWatchdogTimeout();
            return;
          }
          lastForegroundStart = clock.now();
          watchdogTimerId = clock.setTimeout(onWatchdogTimeout, remainingMs);
        };

        const pauseForegroundWatchdog = (): void => {
          if (lastForegroundStart !== null) {
            const elapsed = Math.max(0, clock.now() - lastForegroundStart);
            remainingMs = Math.max(0, remainingMs - elapsed);
            lastForegroundStart = null;
            pausedFromForeground = true;
          }
          clearWatchdog();
        };

        const unsubscribeVisibility = visibility.subscribe((hidden) => {
          if (!activeJob || activeJob.settled) {
            return;
          }
          if (hidden) {
            pauseForegroundWatchdog();
          } else {
            startForegroundWatchdog();
          }
        });

        const onAbort = (): void => {
          settleActiveJob({
            ok: false,
            reason: disposed ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
          });
          terminateWorker();
        };

        if (req.signal) {
          req.signal.addEventListener('abort', onAbort, { once: true });
        }

        activeCleanup = () => {
          clearWatchdog();
          unsubscribeVisibility();
          if (req.signal) {
            req.signal.removeEventListener('abort', onAbort);
          }
        };

        activeJob = {
          jobId: req.jobId,
          epoch,
          onProgress: req.onProgress,
          settle: resolve,
          settled: false,
        };

        // Start watchdog only if page is visible; hidden tabs start paused with 0 elapsed budget.
        if (!visibility.isHidden()) {
          startForegroundWatchdog();
        }

        const inbound: WorkerInboundMessage = {
          type: 'encode',
          epoch,
          jobId: req.jobId,
          file: req.file,
          strategy: req.strategy,
          inspection: req.inspection,
          resolvedWasm,
        };

        try {
          workerInstance.postMessage(inbound, transferList);
        } catch (error) {
          settleActiveJob({
            ok: false,
            reason: 'WORKER_FAILED',
            message:
              error instanceof Error
                ? error.message
                : 'Failed to post job to worker',
          });
          terminateWorker();
        }
      });
    },

    abortInFlight(): void {
      clearInactivityTimer();
      clearBatchIdleTimer();
      if (activeJob) {
        settleActiveJob({
          ok: false,
          reason: disposed ? 'OPTIMIZER_DISPOSED' : 'ABORTED',
        });
      }
      terminateWorker();
    },

    recycle(reason: WorkerRecycleReason): void {
      recycle(reason);
    },

    scheduleBatchIdleRecycle(
      delayMs = DEFAULT_BATCH_IDLE_RECYCLE_MS,
    ): void {
      clearBatchIdleTimer();
      if (disposed || !worker) {
        return;
      }
      batchIdleTimerId = clock.setTimeout(() => {
        batchIdleTimerId = null;
        if (!disposed && !activeJob && worker) {
          recycle('batch-idle');
        }
      }, delayMs);
    },

    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      unsubscribePageHide();
      clearInactivityTimer();
      clearBatchIdleTimer();
      if (activeJob) {
        settleActiveJob({
          ok: false,
          reason: 'OPTIMIZER_DISPOSED',
        });
      }
      terminateWorker();
    },
  };
}
