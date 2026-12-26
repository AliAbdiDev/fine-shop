// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { FakeClock } from './fake-ports';
import { CircuitBreaker } from '../core/circuit-breaker';

import type { PermanentCapabilityDowngradeReason } from '../core/ports';
import type { FallbackReason } from '../types';

describe('CircuitBreaker', () => {
  it('transitions CLOSED -> OPEN after failureThreshold tripping failures', () => {
    const clock = new FakeClock(10_000);
    const breaker = new CircuitBreaker({
      clock,
      failureThreshold: 3,
      cooldownMs: 30_000,
    });

    const trippingReasons: FallbackReason[] = [
      'WORKER_FAILED',
      'TIMEOUT',
      'ENCODE_FAILED',
    ];

    for (let i = 0; i < trippingReasons.length; i++) {
      const attempt = breaker.canAttempt();
      expect(attempt).toEqual({ allowed: true, isProbe: false, breakerEpoch: 0 });
      breaker.recordFailure(trippingReasons[i]!, attempt.breakerEpoch);
    }

    const snap = breaker.getSnapshot();
    expect(snap.state).toBe('OPEN');
    expect(snap.consecutiveFailures).toBe(3);
    expect(snap.openedAt).toBe(10_000);

    expect(breaker.canAttempt()).toEqual({
      allowed: false,
      reason: 'CIRCUIT_OPEN',
      breakerEpoch: 0,
    });
  });

  it('transitions OPEN -> HALF_OPEN after cooldown and enforces strict single-probe lock', () => {
    const clock = new FakeClock(50_000);
    const breaker = new CircuitBreaker({
      clock,
      failureThreshold: 2,
      cooldownMs: 30_000,
    });

    const a1 = breaker.canAttempt();
    breaker.recordFailure('WORKER_FAILED', a1.breakerEpoch);
    const a2 = breaker.canAttempt();
    breaker.recordFailure('TIMEOUT', a2.breakerEpoch);
    expect(breaker.getSnapshot().state).toBe('OPEN');

    // Before cooldown expires -> still OPEN
    clock.advance(29_999);
    expect(breaker.canAttempt().allowed).toBe(false);

    // At cooldownMs -> HALF_OPEN and grants single probe
    clock.advance(1);
    const probe = breaker.canAttempt();
    expect(probe).toEqual({ allowed: true, isProbe: true, breakerEpoch: 0 });
    expect(breaker.getSnapshot().state).toBe('HALF_OPEN');
    expect(breaker.getSnapshot().halfOpenProbeInFlight).toBe(true);

    // Concurrent second request while probe is in flight MUST be rejected
    const concurrent = breaker.canAttempt();
    expect(concurrent).toEqual({
      allowed: false,
      reason: 'CIRCUIT_OPEN',
      breakerEpoch: 0,
    });

    // Probe success closes the breaker
    breaker.recordSuccess(probe.breakerEpoch);
    expect(breaker.getSnapshot()).toMatchObject({
      state: 'CLOSED',
      consecutiveFailures: 0,
      openedAt: null,
      halfOpenProbeInFlight: false,
    });
  });

  it('re-opens HALF_OPEN -> OPEN with fresh openedAt on probe failure', () => {
    const clock = new FakeClock(1_000);
    const breaker = new CircuitBreaker({
      clock,
      failureThreshold: 1,
      cooldownMs: 10_000,
    });

    const first = breaker.canAttempt();
    breaker.recordFailure('WORKER_FAILED', first.breakerEpoch);
    expect(breaker.getSnapshot().state).toBe('OPEN');

    clock.advance(10_000);
    const probe = breaker.canAttempt();
    expect(probe.allowed).toBe(true);
    expect(breaker.getSnapshot().state).toBe('HALF_OPEN');

    clock.advance(500);
    breaker.recordFailure('ENCODE_FAILED', probe.breakerEpoch);

    expect(breaker.getSnapshot()).toMatchObject({
      state: 'OPEN',
      openedAt: 11_500,
      halfOpenProbeInFlight: false,
    });
    expect(breaker.canAttempt().allowed).toBe(false);
  });

  it('ignores stale pre-reset failures, successes, and releaseProbe after reset()', () => {
    const clock = new FakeClock(1_000);
    const breaker = new CircuitBreaker({
      clock,
      failureThreshold: 2,
      cooldownMs: 10_000,
    });

    const preResetAttempt = breaker.canAttempt();
    expect(preResetAttempt.breakerEpoch).toBe(0);

    // Trip and reset mid-flight
    breaker.recordFailure('WORKER_FAILED', preResetAttempt.breakerEpoch);
    breaker.reset();

    expect(breaker.getSnapshot()).toMatchObject({
      state: 'CLOSED',
      consecutiveFailures: 0,
      breakerEpoch: 1,
    });

    // Stale pre-reset failures must be completely ignored
    breaker.recordFailure('WORKER_FAILED', preResetAttempt.breakerEpoch);
    breaker.recordFailure('TIMEOUT', preResetAttempt.breakerEpoch);
    breaker.releaseProbe(preResetAttempt.breakerEpoch);
    expect(breaker.getSnapshot()).toMatchObject({
      state: 'CLOSED',
      consecutiveFailures: 0,
      breakerEpoch: 1,
    });

    // Also verify stale recordSuccess does not clear post-reset failures
    const postReset = breaker.canAttempt();
    expect(postReset.breakerEpoch).toBe(1);
    breaker.recordFailure('WORKER_FAILED', postReset.breakerEpoch);
    breaker.recordSuccess(preResetAttempt.breakerEpoch);
    expect(breaker.getSnapshot().consecutiveFailures).toBe(1);
  });

  it('releaseProbe() on probe abort/exception preserves HALF_OPEN and prevents deadlock', () => {
    const clock = new FakeClock(1_000);
    const breaker = new CircuitBreaker({
      clock,
      failureThreshold: 1,
      cooldownMs: 5_000,
    });

    const a1 = breaker.canAttempt();
    breaker.recordFailure('WORKER_FAILED', a1.breakerEpoch);

    clock.advance(5_000);
    const probe1 = breaker.canAttempt();
    expect(probe1).toEqual({ allowed: true, isProbe: true, breakerEpoch: 0 });
    expect(breaker.canAttempt().allowed).toBe(false);

    // Probe aborted without calling recordSuccess or recordFailure
    breaker.releaseProbe(probe1.breakerEpoch);
    // Idempotent second call
    breaker.releaseProbe(probe1.breakerEpoch);

    expect(breaker.getSnapshot().state).toBe('HALF_OPEN');
    expect(breaker.getSnapshot().halfOpenProbeInFlight).toBe(false);

    // Next attempt can probe again and close breaker
    const probe2 = breaker.canAttempt();
    expect(probe2).toEqual({ allowed: true, isProbe: true, breakerEpoch: 0 });
    breaker.recordSuccess(probe2.breakerEpoch);
    expect(breaker.getSnapshot().state).toBe('CLOSED');
  });

  it('does not trip breaker on non-fatal failures and releases HALF_OPEN probe lock', () => {
    const clock = new FakeClock(1_000);
    const breaker = new CircuitBreaker({
      clock,
      failureThreshold: 2,
      cooldownMs: 5_000,
    });

    const nonTripping: FallbackReason[] = [
      'ABORTED',
      'OPTIMIZER_DISPOSED',
      'INVALID_IMAGE',
      'IMAGE_TOO_LARGE',
      'FILE_UNREADABLE',
      'HEIC_UNSUPPORTED',
      'UNSUPPORTED_FORMAT',
      'DECODE_FAILED',
    ];

    for (const reason of nonTripping) {
      const attempt = breaker.canAttempt();
      breaker.recordFailure(reason, attempt.breakerEpoch);
    }

    expect(breaker.getSnapshot().state).toBe('CLOSED');
    expect(breaker.getSnapshot().consecutiveFailures).toBe(0);

    // Trip to OPEN, advance to HALF_OPEN, then record non-tripping failure on probe
    const f1 = breaker.canAttempt();
    breaker.recordFailure('WORKER_FAILED', f1.breakerEpoch);
    const f2 = breaker.canAttempt();
    breaker.recordFailure('WORKER_FAILED', f2.breakerEpoch);
    clock.advance(5_000);

    const probe = breaker.canAttempt();
    expect(probe.allowed).toBe(true);
    breaker.recordFailure('ABORTED', probe.breakerEpoch);

    expect(breaker.getSnapshot().state).toBe('HALF_OPEN');
    expect(breaker.getSnapshot().halfOpenProbeInFlight).toBe(false);
  });

  it('invokes permanent capability downgrade hook for CSP_BLOCKED and WASM_DISABLED_LOCKDOWN without tripping breaker', () => {
    const downgrades: PermanentCapabilityDowngradeReason[] = [];
    const breaker = new CircuitBreaker({
      failureThreshold: 1,
      onPermanentCapabilityDowngrade: (reason) => {
        downgrades.push(reason);
      },
    });

    const a1 = breaker.canAttempt();
    breaker.recordFailure('CSP_BLOCKED', a1.breakerEpoch);

    const a2 = breaker.canAttempt();
    breaker.recordFailure('WASM_DISABLED_LOCKDOWN', a2.breakerEpoch);

    expect(downgrades).toEqual(['CSP_BLOCKED', 'WASM_DISABLED_LOCKDOWN']);
    expect(breaker.getSnapshot().state).toBe('CLOSED');
    expect(breaker.getSnapshot().consecutiveFailures).toBe(0);
  });
});
