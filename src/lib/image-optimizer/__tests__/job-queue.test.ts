// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { JobQueue } from '../core/job-queue';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('JobQueue', () => {
  it('enforces strict concurrency = 1 FIFO ordering', async () => {
    const queue = new JobQueue();
    let activeCount = 0;
    let maxActive = 0;
    const events: string[] = [];

    const d1 = createDeferred<string>();
    const d2 = createDeferred<string>();
    const d3 = createDeferred<string>();

    const p1 = queue.enqueue({
      run: async () => {
        activeCount += 1;
        maxActive = Math.max(maxActive, activeCount);
        events.push('start:1');
        const val = await d1.promise;
        events.push('end:1');
        activeCount -= 1;
        return val;
      },
    });

    const p2 = queue.enqueue({
      run: async () => {
        activeCount += 1;
        maxActive = Math.max(maxActive, activeCount);
        events.push('start:2');
        const val = await d2.promise;
        events.push('end:2');
        activeCount -= 1;
        return val;
      },
    });

    const p3 = queue.enqueue({
      run: async () => {
        activeCount += 1;
        maxActive = Math.max(maxActive, activeCount);
        events.push('start:3');
        const val = await d3.promise;
        events.push('end:3');
        activeCount -= 1;
        return val;
      },
    });

    await Promise.resolve();
    expect(events).toEqual(['start:1']);

    d1.resolve('one');
    expect(await p1).toEqual({ aborted: false, value: 'one' });
    await Promise.resolve();
    expect(events).toEqual(['start:1', 'end:1', 'start:2']);

    d2.resolve('two');
    expect(await p2).toEqual({ aborted: false, value: 'two' });
    await Promise.resolve();
    expect(events).toEqual(['start:1', 'end:1', 'start:2', 'end:2', 'start:3']);

    d3.resolve('three');
    expect(await p3).toEqual({ aborted: false, value: 'three' });
    expect(maxActive).toBe(1);
    expect(events).toEqual([
      'start:1',
      'end:1',
      'start:2',
      'end:2',
      'start:3',
      'end:3',
    ]);
  });

  it('handles dispose() idempotently, resolves active & queued jobs with OPTIMIZER_DISPOSED, and rejects new enqueues', async () => {
    let onDisposeCount = 0;
    const queue = new JobQueue({
      onDispose: () => {
        onDisposeCount += 1;
      },
    });

    let abortInFlightCount = 0;
    let combinedSignalAborted = false;
    const d1 = createDeferred<string>();

    const p1 = queue.enqueue({
      onAbortInFlight: () => {
        abortInFlightCount += 1;
      },
      run: async ({ signal }) => {
        signal.addEventListener('abort', () => {
          combinedSignalAborted = true;
        });
        return d1.promise;
      },
    });

    let queuedRan = false;
    const p2 = queue.enqueue({
      run: async () => {
        queuedRan = true;
        return 'never';
      },
    });

    await Promise.resolve();
    queue.dispose();
    queue.dispose(); // idempotent

    expect(queue.isDisposed()).toBe(true);
    expect(onDisposeCount).toBe(1);
    expect(abortInFlightCount).toBe(1);
    expect(combinedSignalAborted).toBe(true);
    expect(queuedRan).toBe(false);

    expect(await p1).toEqual({ aborted: true, reason: 'OPTIMIZER_DISPOSED' });
    expect(await p2).toEqual({ aborted: true, reason: 'OPTIMIZER_DISPOSED' });

    // Late settlement of disposed active job must not throw
    d1.resolve('late');
    await Promise.resolve();

    // Post-dispose enqueue resolves immediately
    let postDisposeRan = false;
    const p3 = await queue.enqueue({
      run: async () => {
        postDisposeRan = true;
        return 'nope';
      },
    });
    expect(postDisposeRan).toBe(false);
    expect(p3).toEqual({ aborted: true, reason: 'OPTIMIZER_DISPOSED' });
  });

  it('isolates errors thrown inside onProgress callback', async () => {
    const queue = new JobQueue();
    const res = await queue.enqueue({
      onProgress: () => {
        throw new Error('UI callback boom');
      },
      run: async ({ reportProgress }) => {
        reportProgress(25);
        reportProgress(100);
        return 'done';
      },
    });

    expect(res).toEqual({ aborted: false, value: 'done' });
  });

  it('handles pre-aborted and queued AbortSignal cleanly without blocking subsequent jobs', async () => {
    const queue = new JobQueue();

    const preAborted = new AbortController();
    preAborted.abort();

    let preRan = false;
    const preRes = await queue.enqueue({
      signal: preAborted.signal,
      run: async () => {
        preRan = true;
        return 'nope';
      },
    });
    expect(preRan).toBe(false);
    expect(preRes).toEqual({ aborted: true, reason: 'ABORTED' });

    // Job 1 occupies queue while Job 2 (queued) is aborted before starting
    const d1 = createDeferred<string>();
    const c2 = new AbortController();
    let job2Ran = false;

    const p1 = queue.enqueue({ run: () => d1.promise });
    const p2 = queue.enqueue({
      signal: c2.signal,
      run: async () => {
        job2Ran = true;
        return 'job2';
      },
    });
    const p3 = queue.enqueue({ run: async () => 'job3' });

    await Promise.resolve();
    c2.abort();

    expect(await p2).toEqual({ aborted: true, reason: 'ABORTED' });
    expect(job2Ran).toBe(false);

    d1.resolve('job1');
    expect(await p1).toEqual({ aborted: false, value: 'job1' });
    expect(await p3).toEqual({ aborted: false, value: 'job3' });
  });

  it('handles in-flight abort immediately, starts next queued job, and prevents late settlement from clobbering active job', async () => {
    const queue = new JobQueue();
    const c1 = new AbortController();
    const hangingJob1 = createDeferred<string>();
    const d2 = createDeferred<string>();
    const d3 = createDeferred<string>();

    let abortInFlightCalled = 0;
    const events: string[] = [];

    const p1 = queue.enqueue({
      signal: c1.signal,
      onAbortInFlight: () => {
        abortInFlightCalled += 1;
        events.push('abortInFlight:1');
      },
      run: async () => {
        events.push('start:1');
        return hangingJob1.promise;
      },
    });

    const p2 = queue.enqueue({
      run: async () => {
        events.push('start:2');
        const val = await d2.promise;
        events.push('end:2');
        return val;
      },
    });

    const p3 = queue.enqueue({
      run: async () => {
        events.push('start:3');
        const val = await d3.promise;
        events.push('end:3');
        return val;
      },
    });

    await Promise.resolve();
    expect(events).toEqual(['start:1']);

    // Abort in-flight job 1 while hangingJob1 is still pending
    c1.abort();

    expect(abortInFlightCalled).toBe(1);
    expect(await p1).toEqual({ aborted: true, reason: 'ABORTED' });

    // Job 2 MUST start immediately without waiting for hangingJob1
    await Promise.resolve();
    expect(events).toEqual(['start:1', 'abortInFlight:1', 'start:2']);

    // Late resolution of job 1 MUST NOT clear inFlight or start job 3 prematurely!
    hangingJob1.resolve('stale-1');
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual(['start:1', 'abortInFlight:1', 'start:2']);

    // Now finish job 2 -> job 3 starts normally
    d2.resolve('ok-2');
    expect(await p2).toEqual({ aborted: false, value: 'ok-2' });
    await Promise.resolve();
    expect(events).toEqual([
      'start:1',
      'abortInFlight:1',
      'start:2',
      'end:2',
      'start:3',
    ]);

    d3.resolve('ok-3');
    expect(await p3).toEqual({ aborted: false, value: 'ok-3' });
  });

  it('prevents late rejection of an aborted in-flight run() from affecting the next active job', async () => {
    const queue = new JobQueue();
    const c1 = new AbortController();
    const hangingReject1 = createDeferred<string>();
    const d2 = createDeferred<string>();

    const p1 = queue.enqueue({
      signal: c1.signal,
      run: () => hangingReject1.promise,
    });
    const p2 = queue.enqueue({
      run: () => d2.promise,
    });

    await Promise.resolve();
    c1.abort();
    expect(await p1).toEqual({ aborted: true, reason: 'ABORTED' });

    // Late rejection of aborted job 1 must be safely ignored
    hangingReject1.reject(new Error('late worker crash'));
    await Promise.resolve();
    await Promise.resolve();

    d2.resolve('ok-2');
    expect(await p2).toEqual({ aborted: false, value: 'ok-2' });
  });
});
