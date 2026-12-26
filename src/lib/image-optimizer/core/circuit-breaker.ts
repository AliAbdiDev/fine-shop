import { isFiniteNumber, isNull } from '@sindresorhus/is';

import type {
  CircuitBreakerSnapshot,
  CircuitBreakerState,
  FallbackReason,
  SkippedReason,
} from '../types';
import type {
  ClockPort,
  PermanentCapabilityDowngradeReason,
} from './ports';

export const DEFAULT_FAILURE_THRESHOLD = 3;
export const DEFAULT_COOLDOWN_MS = 30_000;

const TRIPPING_FAILURES = new Set<FallbackReason | SkippedReason>([
  'WORKER_FAILED',
  'TIMEOUT',
  'ENCODE_FAILED',
]);

export type CanAttemptResult =
  | {
      readonly allowed: true;
      readonly isProbe: boolean;
      readonly breakerEpoch: number;
    }
  | {
      readonly allowed: false;
      readonly reason: 'CIRCUIT_OPEN';
      readonly breakerEpoch: number;
    };

export interface CircuitBreakerOptions {
  readonly clock?: Pick<ClockPort, 'now'>;
  readonly failureThreshold?: number;
  readonly cooldownMs?: number;
  readonly onPermanentCapabilityDowngrade?: (
    reason: PermanentCapabilityDowngradeReason,
  ) => void;
}

const DEFAULT_CLOCK: Pick<ClockPort, 'now'> = {
  now: () => Date.now(),
};

export class CircuitBreaker {
  private readonly clock: Pick<ClockPort, 'now'>;
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private readonly onPermanentCapabilityDowngrade?: (
    reason: PermanentCapabilityDowngradeReason,
  ) => void;

  private state: CircuitBreakerState = 'CLOSED';
  private consecutiveFailures = 0;
  private openedAt: number | null = null;
  private halfOpenProbeInFlight = false;
  private breakerEpoch = 0;

  constructor(options: CircuitBreakerOptions = {}) {
    this.clock = options.clock ?? DEFAULT_CLOCK;
    this.failureThreshold =
      isFiniteNumber(options.failureThreshold) && options.failureThreshold >= 1
        ? Math.floor(options.failureThreshold)
        : DEFAULT_FAILURE_THRESHOLD;
    this.cooldownMs =
      isFiniteNumber(options.cooldownMs) && options.cooldownMs >= 1
        ? Math.floor(options.cooldownMs)
        : DEFAULT_COOLDOWN_MS;
    this.onPermanentCapabilityDowngrade =
      options.onPermanentCapabilityDowngrade;
  }

  canAttempt(): CanAttemptResult {
    if (this.state === 'CLOSED') {
      return {
        allowed: true,
        isProbe: false,
        breakerEpoch: this.breakerEpoch,
      };
    }

    if (this.state === 'OPEN') {
      const elapsed = isNull(this.openedAt)
        ? this.cooldownMs
        : this.clock.now() - this.openedAt;

      if (elapsed >= this.cooldownMs) {
        this.state = 'HALF_OPEN';
        this.halfOpenProbeInFlight = true;
        return {
          allowed: true,
          isProbe: true,
          breakerEpoch: this.breakerEpoch,
        };
      }

      return {
        allowed: false,
        reason: 'CIRCUIT_OPEN',
        breakerEpoch: this.breakerEpoch,
      };
    }

    // HALF_OPEN: enforce strict single-probe lock.
    if (this.halfOpenProbeInFlight) {
      return {
        allowed: false,
        reason: 'CIRCUIT_OPEN',
        breakerEpoch: this.breakerEpoch,
      };
    }

    this.halfOpenProbeInFlight = true;
    return {
      allowed: true,
      isProbe: true,
      breakerEpoch: this.breakerEpoch,
    };
  }

  recordSuccess(jobBreakerEpoch: number): void {
    if (jobBreakerEpoch !== this.breakerEpoch) {
      return;
    }
    this.state = 'CLOSED';
    this.consecutiveFailures = 0;
    this.openedAt = null;
    this.halfOpenProbeInFlight = false;
  }

  recordFailure(
    reason: FallbackReason | SkippedReason,
    jobBreakerEpoch: number,
  ): void {
    if (jobBreakerEpoch !== this.breakerEpoch) {
      return;
    }

    if (reason === 'CSP_BLOCKED' || reason === 'WASM_DISABLED_LOCKDOWN') {
      if (this.state === 'HALF_OPEN') {
        this.halfOpenProbeInFlight = false;
      }
      this.onPermanentCapabilityDowngrade?.(reason);
      return;
    }

    if (!TRIPPING_FAILURES.has(reason)) {
      if (this.state === 'HALF_OPEN') {
        this.halfOpenProbeInFlight = false;
      }
      return;
    }

    if (this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.openedAt = this.clock.now();
      this.halfOpenProbeInFlight = false;
      return;
    }

    if (this.state === 'CLOSED') {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= this.failureThreshold) {
        this.state = 'OPEN';
        this.openedAt = this.clock.now();
        this.halfOpenProbeInFlight = false;
      }
    }
  }

  releaseProbe(jobBreakerEpoch: number): void {
    if (jobBreakerEpoch !== this.breakerEpoch) {
      return;
    }
    if (this.state === 'HALF_OPEN' && this.halfOpenProbeInFlight) {
      this.halfOpenProbeInFlight = false;
    }
  }

  reset(): void {
    this.breakerEpoch += 1;
    this.state = 'CLOSED';
    this.consecutiveFailures = 0;
    this.openedAt = null;
    this.halfOpenProbeInFlight = false;
  }

  getSnapshot(): CircuitBreakerSnapshot {
    return {
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      openedAt: this.openedAt,
      halfOpenProbeInFlight: this.halfOpenProbeInFlight,
      breakerEpoch: this.breakerEpoch,
      failureThreshold: this.failureThreshold,
      cooldownMs: this.cooldownMs,
    };
  }
}
