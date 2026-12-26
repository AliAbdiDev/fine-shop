import { isFiniteNumber, isFunction, isNull, isString } from '@sindresorhus/is';

import { verifyEncodedMagicBytes } from '../core/sanitize';

import type {
  PermanentCapabilityDowngradeReason,
  RuntimeCapabilities,
  RuntimeDetectorPort,
} from '../core/ports';
import type { DeviceTier } from '../types';

interface NavigatorWithDeviceMemory extends Navigator {
  readonly deviceMemory?: number;
}

// Minimal valid WebAssembly module containing a v128.const + i32x4.splat probe.
const SIMD_PROBE_BYTES = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8,
  0, 65, 0, 253, 15, 253, 98, 11,
]);

interface CachedSessionProbes {
  readonly deviceTier: DeviceTier;
  readonly isSafariOrIOS: boolean;
  readonly supportsWorker: boolean;
  readonly supportsOffscreenCanvas: boolean;
  readonly supportsNativeWebpWorker: boolean | null;
  readonly supportsNativeWebpMain: boolean | null;
  readonly supportsWasm: boolean;
  readonly supportsSimd: boolean;
}

let cachedSessionProbes: CachedSessionProbes | null = null;
let cachedHeicSupported: boolean | null = null;
let cachedPermanentDowngrade: PermanentCapabilityDowngradeReason | null = null;

export function isBrowserEnvironment(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

export function detectWasmSimdSupport(): boolean {
  if (
    typeof WebAssembly !== 'object' ||
    !isFunction(WebAssembly.validate)
  ) {
    return false;
  }
  try {
    return WebAssembly.validate(SIMD_PROBE_BYTES);
  } catch {
    return false;
  }
}

function detectSafariOrIOS(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }

  const ua = isString(navigator.userAgent) ? navigator.userAgent : '';
  const platform = isString(navigator.platform) ? navigator.platform : '';
  const maxTouchPoints = isFiniteNumber(navigator.maxTouchPoints)
    ? navigator.maxTouchPoints
    : 0;

  const isIOSDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);

  const isSafariBrowser =
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|Android/i.test(ua);

  return isIOSDevice || isSafariBrowser;
}

function detectDeviceTier(isSafariOrIOS: boolean): DeviceTier {
  if (typeof navigator === 'undefined') {
    return 'mid';
  }

  const nav = navigator as NavigatorWithDeviceMemory;
  const deviceMemory = isFiniteNumber(nav.deviceMemory)
    ? nav.deviceMemory
    : null;
  const hardwareConcurrency = isFiniteNumber(nav.hardwareConcurrency)
    ? nav.hardwareConcurrency
    : null;

  if (
    (!isNull(deviceMemory) && deviceMemory <= 2) ||
    (!isNull(hardwareConcurrency) && hardwareConcurrency <= 2)
  ) {
    return 'low';
  }

  if (
    (!isNull(deviceMemory) && deviceMemory <= 4) ||
    (!isNull(hardwareConcurrency) && hardwareConcurrency <= 4) ||
    (isSafariOrIOS && isNull(deviceMemory))
  ) {
    return 'mid';
  }

  if (isNull(deviceMemory) && isNull(hardwareConcurrency)) {
    return 'mid';
  }

  return 'high';
}

async function probeNativeWebpOffscreen(): Promise<boolean | null> {
  if (typeof OffscreenCanvas !== 'function') {
    return null;
  }

  const canvas = new OffscreenCanvas(2, 2);
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx || !isFunction(canvas.convertToBlob)) {
      return false;
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 2, 2);

    const blob = await canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.8,
    });
    if (!blob || blob.size === 0) {
      return false;
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    return verifyEncodedMagicBytes(bytes, 'image/webp');
  } catch {
    return false;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function probeNativeWebpMainCanvas(): Promise<boolean | null> {
  if (typeof document === 'undefined' || !isFunction(document.createElement)) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 2;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx || !isFunction(canvas.toBlob)) {
      return false;
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 2, 2);

    const blob = await new Promise<Blob | null>((resolve) => {
      let settled = false;
      const timerId = globalThis.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 2_000);

      const finish = (value: Blob | null) => {
        if (settled) {
          return;
        }
        settled = true;
        globalThis.clearTimeout(timerId);
        resolve(value);
      };

      try {
        canvas.toBlob((result) => finish(result), 'image/webp', 0.8);
      } catch {
        finish(null);
      }
    });

    if (!blob || blob.size === 0) {
      return false;
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    return verifyEncodedMagicBytes(bytes, 'image/webp');
  } catch {
    return false;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function resolveSessionProbes(): Promise<CachedSessionProbes> {
  if (!isNull(cachedSessionProbes)) {
    return cachedSessionProbes;
  }

  const isSafariOrIOS = detectSafariOrIOS();
  const deviceTier = detectDeviceTier(isSafariOrIOS);
  const supportsWorker = typeof Worker === 'function';
  const supportsOffscreenCanvas = typeof OffscreenCanvas === 'function';
  const supportsWasm =
    typeof WebAssembly === 'object' &&
    isFunction(WebAssembly.compile) &&
    isFunction(WebAssembly.instantiate);
  const supportsSimd = supportsWasm && detectWasmSimdSupport();

  const [supportsNativeWebpWorker, supportsNativeWebpMain] = await Promise.all([
    probeNativeWebpOffscreen(),
    probeNativeWebpMainCanvas(),
  ]);

  cachedSessionProbes = {
    deviceTier,
    isSafariOrIOS,
    supportsWorker,
    supportsOffscreenCanvas,
    supportsNativeWebpWorker,
    supportsNativeWebpMain,
    supportsWasm,
    supportsSimd,
  };

  return cachedSessionProbes;
}

export function createBrowserRuntimeDetector(): RuntimeDetectorPort {
  return {
    async getCapabilities(): Promise<RuntimeCapabilities> {
      if (!isBrowserEnvironment()) {
        return {
          isBrowser: false,
          deviceTier: 'mid',
          supportsWorker: false,
          supportsOffscreenCanvas: false,
          supportsNativeWebpWorker: null,
          supportsNativeWebpMain: null,
          supportsWasm: false,
          supportsSimd: false,
          heicSupported: null,
          isSafariOrIOS: false,
          permanentDowngradeReason: null,
        };
      }

      const probes = await resolveSessionProbes();

      return {
        isBrowser: true,
        deviceTier: probes.deviceTier,
        supportsWorker: probes.supportsWorker,
        supportsOffscreenCanvas: probes.supportsOffscreenCanvas,
        supportsNativeWebpWorker: probes.supportsNativeWebpWorker,
        supportsNativeWebpMain: probes.supportsNativeWebpMain,
        supportsWasm: probes.supportsWasm,
        supportsSimd: probes.supportsSimd,
        heicSupported: cachedHeicSupported,
        isSafariOrIOS: probes.isSafariOrIOS,
        permanentDowngradeReason: cachedPermanentDowngrade,
      };
    },

    markPermanentDowngrade(reason: PermanentCapabilityDowngradeReason): void {
      // CSP_BLOCKED takes precedence over WASM_DISABLED_LOCKDOWN if both occur.
      if (cachedPermanentDowngrade !== 'CSP_BLOCKED') {
        cachedPermanentDowngrade = reason;
      }
    },

    getHeicSupport(): boolean | null {
      return cachedHeicSupported;
    },

    setHeicSupport(supported: boolean): void {
      cachedHeicSupported = supported;
    },
  };
}
