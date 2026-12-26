import encode, { init } from '@jsquash/webp/encode';
import { isFunction, isNull, isString } from '@sindresorhus/is';

import { detectWasmSimdSupport } from './device-tier';

import type { FallbackReason, WasmVariant, WebpEncodeOptions } from '../types';
import type { WebPModule } from '@jsquash/webp/codec/enc/webp_enc.js';

const WASM_INIT_TIMEOUT_MS = 10_000;

export interface ResolvedWasmPayload {
  readonly wasmUrl: string;
  readonly wasmSimdUrl: string;
  readonly preloadedVariant?: WasmVariant;
  readonly preloadedModule?: WebAssembly.Module;
  readonly preloadedBytes?: ArrayBuffer | Uint8Array;
  readonly preloadedUrl?: string;
}

export type WasmInitResult =
  | { readonly ok: true; readonly module: WebPModule; readonly variant: WasmVariant }
  | {
      readonly ok: false;
      readonly reason: FallbackReason;
      readonly isFatalCapability: boolean;
      readonly message: string;
    };

class WasmHttpError extends Error {
  readonly status: number;

  constructor(status: number, url: string) {
    super(`Failed to fetch WASM binary (${status}) from ${url}`);
    this.name = 'WasmHttpError';
    this.status = status;
  }
}

interface ClassifiedWasmError {
  readonly reason: FallbackReason;
  readonly isFatalCapability: boolean;
  readonly retryable: boolean;
  readonly message: string;
}

function isWebAssemblyModule(value: unknown): value is WebAssembly.Module {
  return (
    typeof WebAssembly === 'object' &&
    isFunction(WebAssembly.Module) &&
    value instanceof WebAssembly.Module
  );
}

export function classifyWasmError(error: unknown): ClassifiedWasmError {
  const message = error instanceof Error ? error.message : String(error);
  const name = error instanceof Error ? error.name : '';

  if (
    (typeof WebAssembly === 'object' &&
      isFunction(WebAssembly.CompileError) &&
      error instanceof WebAssembly.CompileError) ||
    name === 'CompileError' ||
    name === 'SecurityError' ||
    name === 'EvalError' ||
    /Content Security Policy|\bCSP\b|wasm-unsafe-eval|unsafe-wasm-eval|Refused to/i.test(
      message,
    )
  ) {
    return {
      reason: 'CSP_BLOCKED',
      isFatalCapability: true,
      retryable: false,
      message,
    };
  }

  if (error instanceof WasmHttpError) {
    const isTransient5xx = error.status >= 500 && error.status < 600;
    return {
      reason: 'WORKER_FAILED',
      isFatalCapability: false,
      retryable: isTransient5xx,
      message,
    };
  }

  const isTransient =
    error instanceof TypeError ||
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    /network|fetch|timeout|aborted/i.test(message);

  return {
    reason: 'WORKER_FAILED',
    isFatalCapability: false,
    retryable: isTransient,
    message,
  };
}

function resolveWorkerWasmUrl(rawUrl: string): string {
  if (
    typeof self !== 'undefined' &&
    self.location &&
    isString(self.location.origin) &&
    self.location.origin !== 'null'
  ) {
    try {
      return new URL(rawUrl, self.location.origin).href;
    } catch {
      return rawUrl;
    }
  }
  return rawUrl;
}

function computeWasmSourceKey(
  variant: WasmVariant,
  payload: ResolvedWasmPayload,
): string {
  if (payload.preloadedVariant === variant) {
    if (isWebAssemblyModule(payload.preloadedModule)) {
      return `${variant}:preloaded-module`;
    }
    if (
      payload.preloadedBytes instanceof ArrayBuffer ||
      payload.preloadedBytes instanceof Uint8Array
    ) {
      return `${variant}:preloaded-bytes:${payload.preloadedBytes.byteLength}`;
    }
    if (isString(payload.preloadedUrl)) {
      return `${variant}:url:${payload.preloadedUrl}`;
    }
  }
  const targetUrl =
    variant === 'simd' ? payload.wasmSimdUrl : payload.wasmUrl;
  return `${variant}:url:${targetUrl}`;
}

let cachedKey: string | null = null;
let cachedModule: WebPModule | null = null;
let inFlightKey: string | null = null;
let inFlightPromise: Promise<WasmInitResult> | null = null;

async function fetchAndCompileWasm(
  url: string,
  timeoutMs: number,
): Promise<WebAssembly.Module> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const resolvedUrl = resolveWorkerWasmUrl(url);
    const response = await fetch(resolvedUrl, {
      credentials: 'same-origin',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new WasmHttpError(response.status, resolvedUrl);
    }

    const bytes = await response.arrayBuffer();
    return await WebAssembly.compile(bytes);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function compilePreloadedBytes(
  bytes: ArrayBuffer | Uint8Array,
): Promise<WebAssembly.Module> {
  const bufferSource: BufferSource =
    bytes instanceof Uint8Array ? new Uint8Array(bytes) : bytes;
  return WebAssembly.compile(bufferSource);
}

async function attemptInitOnce(
  variant: WasmVariant,
  payload: ResolvedWasmPayload,
): Promise<WebPModule> {
  let compiledModule: WebAssembly.Module;

  if (payload.preloadedVariant === variant) {
    if (isWebAssemblyModule(payload.preloadedModule)) {
      compiledModule = payload.preloadedModule;
    } else if (
      payload.preloadedBytes instanceof ArrayBuffer ||
      payload.preloadedBytes instanceof Uint8Array
    ) {
      compiledModule = await compilePreloadedBytes(payload.preloadedBytes);
    } else {
      const targetUrl = isString(payload.preloadedUrl)
        ? payload.preloadedUrl
        : variant === 'simd'
          ? payload.wasmSimdUrl
          : payload.wasmUrl;
      compiledModule = await fetchAndCompileWasm(
        targetUrl,
        WASM_INIT_TIMEOUT_MS,
      );
    }
  } else {
    const targetUrl =
      variant === 'simd' ? payload.wasmSimdUrl : payload.wasmUrl;
    compiledModule = await fetchAndCompileWasm(
      targetUrl,
      WASM_INIT_TIMEOUT_MS,
    );
  }

  // Always invoke init(compiledModule) directly so @jsquash/webp's module state is bound/replaced.
  return init(compiledModule);
}

async function loadAndInitWithRetry(
  variant: WasmVariant,
  payload: ResolvedWasmPayload,
): Promise<WasmInitResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const mod = await attemptInitOnce(variant, payload);
      return { ok: true, module: mod, variant };
    } catch (error) {
      const classified = classifyWasmError(error);
      if (!classified.retryable || attempt === 1) {
        return {
          ok: false,
          reason: classified.reason,
          isFatalCapability: classified.isFatalCapability,
          message: classified.message,
        };
      }
    }
  }

  return {
    ok: false,
    reason: 'WORKER_FAILED',
    isFatalCapability: false,
    message: 'WASM initialization failed after retry',
  };
}

export async function ensureWebpWasmModule(
  payload: ResolvedWasmPayload,
): Promise<WasmInitResult> {
  if (
    typeof WebAssembly !== 'object' ||
    !isFunction(WebAssembly.compile) ||
    !isFunction(WebAssembly.instantiate)
  ) {
    return {
      ok: false,
      reason: 'WASM_DISABLED_LOCKDOWN',
      isFatalCapability: true,
      message: 'WebAssembly is disabled in this runtime',
    };
  }

  const variant: WasmVariant = detectWasmSimdSupport() ? 'simd' : 'non-simd';
  const key = computeWasmSourceKey(variant, payload);

  if (!isNull(cachedModule) && cachedKey === key) {
    return { ok: true, module: cachedModule, variant };
  }

  if (!isNull(inFlightPromise) && inFlightKey === key) {
    return inFlightPromise;
  }

  inFlightKey = key;
  const promise = loadAndInitWithRetry(variant, payload).then((result) => {
    if (result.ok) {
      cachedKey = key;
      cachedModule = result.module;
    } else {
      cachedKey = null;
      cachedModule = null;
    }
    if (inFlightPromise === promise) {
      inFlightPromise = null;
      inFlightKey = null;
    }
    return result;
  });

  inFlightPromise = promise;
  return promise;
}

export async function encodeImageDataToWebp(
  imageData: ImageData,
  options: WebpEncodeOptions,
): Promise<Uint8Array> {
  const buffer = await encode(imageData, options);
  return new Uint8Array(buffer);
}
