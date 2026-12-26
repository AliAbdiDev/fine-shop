import { isNull, isUndefined } from '@sindresorhus/is';

import type { ProgressCallback } from '../types';

export interface JobRunContext {
  readonly signal: AbortSignal;
  readonly reportProgress: (percent: number) => void;
}

export interface EnqueueJobParams<T> {
  readonly signal?: AbortSignal;
  readonly onProgress?: ProgressCallback;
  readonly onAbortInFlight?: () => void;
  readonly run: (ctx: JobRunContext) => Promise<T>;
}

export type JobQueueResult<T> =
  | { readonly aborted: false; readonly value: T }
  | {
      readonly aborted: true;
      readonly reason: 'ABORTED' | 'OPTIMIZER_DISPOSED';
    };

interface QueuedEntry<T> {
  readonly params: EnqueueJobParams<T>;
  readonly resolve: (result: JobQueueResult<T>) => void;
  readonly reject: (error: unknown) => void;
  readonly cleanupWaitListener: () => void;
}

interface ActiveJobHandle {
  abortForDispose: () => void;
}

function combineAbortSignals(
  userSignal?: AbortSignal,
  disposeSignal?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();

  if (userSignal?.aborted) {
    controller.abort(userSignal.reason);
    return { signal: controller.signal, cleanup: () => {} };
  }

  if (disposeSignal?.aborted) {
    controller.abort(disposeSignal.reason);
    return { signal: controller.signal, cleanup: () => {} };
  }

  const onUserAbort = () => {
    controller.abort(userSignal?.reason);
  };
  const onDisposeAbort = () => {
    controller.abort(disposeSignal?.reason);
  };

  userSignal?.addEventListener('abort', onUserAbort, { once: true });
  disposeSignal?.addEventListener('abort', onDisposeAbort, { once: true });

  const cleanup = () => {
    userSignal?.removeEventListener('abort', onUserAbort);
    disposeSignal?.removeEventListener('abort', onDisposeAbort);
  };

  return { signal: controller.signal, cleanup };
}

export class JobQueue {
  private readonly waitingQueue: Array<QueuedEntry<unknown>> = [];
  private readonly disposeController = new AbortController();
  private readonly onDispose?: () => void;
  private inFlight: ActiveJobHandle | null = null;
  private disposed = false;

  constructor(options?: { readonly onDispose?: () => void }) {
    this.onDispose = options?.onDispose;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  enqueue<T>(params: EnqueueJobParams<T>): Promise<JobQueueResult<T>> {
    if (this.disposed) {
      return Promise.resolve({
        aborted: true,
        reason: 'OPTIMIZER_DISPOSED',
      });
    }

    if (params.signal?.aborted) {
      return Promise.resolve({
        aborted: true,
        reason: 'ABORTED',
      });
    }

    return new Promise<JobQueueResult<T>>((resolve, reject) => {
      let removed = false;
      let entryRef: QueuedEntry<T> | null = null;

      const onQueuedAbort = () => {
        if (removed || isNull(entryRef)) {
          return;
        }
        removed = true;
        const idx = this.waitingQueue.indexOf(
          entryRef as QueuedEntry<unknown>,
        );
        if (idx !== -1) {
          this.waitingQueue.splice(idx, 1);
        }
        cleanupWaitListener();
        resolve({ aborted: true, reason: 'ABORTED' });
      };

      const cleanupWaitListener = () => {
        params.signal?.removeEventListener('abort', onQueuedAbort);
      };

      if (!isUndefined(params.signal)) {
        params.signal.addEventListener('abort', onQueuedAbort, { once: true });
      }

      entryRef = {
        params,
        resolve,
        reject,
        cleanupWaitListener,
      };

      this.waitingQueue.push(entryRef as QueuedEntry<unknown>);
      this.pump();
    });
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    const queued = this.waitingQueue.splice(0, this.waitingQueue.length);
    for (const entry of queued) {
      entry.cleanupWaitListener();
      entry.resolve({ aborted: true, reason: 'OPTIMIZER_DISPOSED' });
    }

    this.disposeController.abort();

    if (!isNull(this.inFlight)) {
      const current = this.inFlight;
      this.inFlight = null;
      current.abortForDispose();
    }

    try {
      this.onDispose?.();
    } catch {
      // Dispose cleanup errors must never surface synchronously.
    }
  }

  private pump(): void {
    if (this.disposed || !isNull(this.inFlight)) {
      return;
    }

    const next = this.waitingQueue.shift();
    if (isUndefined(next)) {
      return;
    }

    next.cleanupWaitListener();

    if (next.params.signal?.aborted) {
      next.resolve({ aborted: true, reason: 'ABORTED' });
      this.pump();
      return;
    }

    this.startEntry(next);
  }

  private startEntry<T>(entry: QueuedEntry<T>): void {
    const { params, resolve, reject } = entry;
    let settled = false;

    const combined = combineAbortSignals(
      params.signal,
      this.disposeController.signal,
    );

    const reportProgress = (percent: number): void => {
      try {
        params.onProgress?.(percent);
      } catch {
        // Isolate caller progress callback errors.
      }
    };

    const cleanupAll = () => {
      params.signal?.removeEventListener('abort', onUserAbort);
      combined.cleanup();
    };

    const triggerAbortInFlight = () => {
      try {
        params.onAbortInFlight?.();
      } catch {
        // Ignore abort cleanup exceptions so queue continues pumping.
      }
    };

    const onUserAbort = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanupAll();
      if (this.inFlight === handle) {
        this.inFlight = null;
      }
      triggerAbortInFlight();
      resolve({ aborted: true, reason: 'ABORTED' });
      this.pump();
    };

    const handle: ActiveJobHandle = {
      abortForDispose: () => {
        if (settled) {
          return;
        }
        settled = true;
        cleanupAll();
        if (this.inFlight === handle) {
          this.inFlight = null;
        }
        triggerAbortInFlight();
        resolve({ aborted: true, reason: 'OPTIMIZER_DISPOSED' });
      },
    };

    this.inFlight = handle;

    if (!isUndefined(params.signal)) {
      params.signal.addEventListener('abort', onUserAbort, { once: true });
    }

    Promise.resolve()
      .then(() =>
        params.run({
          signal: combined.signal,
          reportProgress,
        }),
      )
      .then(
        (value) => {
          if (settled) {
            return;
          }
          settled = true;
          cleanupAll();
          if (this.inFlight === handle) {
            this.inFlight = null;
          }
          resolve({ aborted: false, value });
          this.pump();
        },
        (error) => {
          if (settled) {
            return;
          }
          settled = true;
          cleanupAll();
          if (this.inFlight === handle) {
            this.inFlight = null;
          }
          reject(error);
          this.pump();
        },
      );
  }
}
