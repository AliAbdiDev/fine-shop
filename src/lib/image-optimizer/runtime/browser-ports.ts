import {
  createBrowserRuntimeDetector,
  isBrowserEnvironment,
} from './device-tier';
import { browserFileSliceReader } from './file-reader';
import { createMainThreadFallbackEncoder } from './main-thread-fallback';
import { createWorkerHost } from './worker-host';

import type {
  ClockPort,
  LoggerPort,
  OptimizerPorts,
  PageLifecyclePort,
  VisibilityPort,
  WorkerHostPort,
} from '../core/ports';

function createNoopWorkerHost(): WorkerHostPort {
  return {
    async encode() {
      return { ok: false, reason: 'RUNTIME_UNSUPPORTED' };
    },
    abortInFlight() {
      // No-op outside browser environments.
    },
    recycle() {
      // No-op outside browser environments.
    },
    scheduleBatchIdleRecycle() {
      // No-op outside browser environments.
    },
    dispose() {
      // No-op outside browser environments.
    },
  };
}

export function createBrowserPorts(): OptimizerPorts {
  const clock: ClockPort = {
    now: () => Date.now(),
    setTimeout: (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id: unknown) => {
      if (id !== null && id !== undefined) {
        globalThis.clearTimeout(
          id as ReturnType<typeof globalThis.setTimeout>,
        );
      }
    },
  };

  const visibility: VisibilityPort = {
    isHidden: () =>
      typeof document !== 'undefined' ? document.hidden === true : false,
    subscribe: (cb: (hidden: boolean) => void) => {
      if (
        typeof document === 'undefined' ||
        typeof document.addEventListener !== 'function'
      ) {
        return () => {};
      }
      const handler = (): void => {
        cb(document.hidden === true);
      };
      document.addEventListener('visibilitychange', handler);
      return () => {
        document.removeEventListener('visibilitychange', handler);
      };
    },
  };

  const pageLifecycle: PageLifecyclePort = {
    onPageHide: (cb: () => void) => {
      if (
        typeof window === 'undefined' ||
        typeof window.addEventListener !== 'function'
      ) {
        return () => {};
      }
      const handler = (): void => {
        cb();
      };
      window.addEventListener('pagehide', handler);
      return () => {
        window.removeEventListener('pagehide', handler);
      };
    },
  };

  const logger: LoggerPort = {
    warn: (msg: string, meta?: Record<string, unknown>) => {
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        if (meta !== undefined) {
          console.warn(`[image-optimizer] ${msg}`, meta);
        } else {
          console.warn(`[image-optimizer] ${msg}`);
        }
      }
    },
  };

  const workerHost: WorkerHostPort =
    isBrowserEnvironment() && typeof Worker === 'function'
      ? createWorkerHost({
          clock,
          visibility,
          pageLifecycle,
          logger,
        })
      : createNoopWorkerHost();

  return {
    clock,
    fileReader: browserFileSliceReader,
    runtimeDetector: createBrowserRuntimeDetector(),
    workerHost,
    fallbackEncoder: createMainThreadFallbackEncoder(clock),
    visibility,
    pageLifecycle,
    logger,
  };
}
