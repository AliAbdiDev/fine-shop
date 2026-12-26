import {
  isBoolean,
  isFiniteNumber,
  isNonEmptyStringAndNotWhitespace,
  isString,
} from '@sindresorhus/is';

import type {
  OptimizerConfig,
  OptimizerOptions,
  PresetConfig,
  PresetName,
  SanitizedOptimizerOptions,
} from '../types';

export const DEFAULT_PRESET: PresetName = 'product';
export const DEFAULT_MAX_INPUT_BYTES = 50 * 1024 * 1024;
export const DEFAULT_MAX_DECODE_DIMENSION = 12_000;
export const DEFAULT_MAX_DECODE_PIXELS = 50_000_000;
export const LOW_TIER_MAX_DECODE_DIMENSION = 6_144;
export const LOW_TIER_MAX_DECODE_PIXELS = 24_000_000;
export const DEFAULT_MAX_CANVAS_EDGE = 4_096;
export const DEFAULT_MAX_CANVAS_PIXELS = 16_000_000;
export const LOW_TIER_MAX_CANVAS_PIXELS = 4_000_000;
export const MIN_OUTPUT_DIMENSION = 16;
export const MAX_OUTPUT_DIMENSION = 16_383;
export const DEFAULT_MAX_ASPECT_RATIO = 20;
export const DEFAULT_TIMEOUT_MS = 20_000;
export const DEFAULT_WASM_URL = '/wasm/webp_enc.wasm';
export const DEFAULT_WASM_SIMD_URL = '/wasm/webp_enc_simd.wasm';

export const OPTIMIZER_PRESETS: Record<PresetName, PresetConfig> = {
  product: {
    maxDimension: 1600,
    quality: 0.82,
    jpegQuality: 0.85,
    maxOutputBytes: 400_000,
    stripMetadata: true,
    allowJpegFallback: true,
  },
  avatar: {
    maxDimension: 512,
    quality: 0.8,
    jpegQuality: 0.82,
    maxOutputBytes: 120_000,
    stripMetadata: true,
    allowJpegFallback: true,
  },
  thumbnail: {
    maxDimension: 400,
    quality: 0.75,
    jpegQuality: 0.78,
    maxOutputBytes: 80_000,
    stripMetadata: true,
    allowJpegFallback: true,
  },
  document: {
    maxDimension: 2048,
    quality: 0.88,
    jpegQuality: 0.88,
    maxOutputBytes: 900_000,
    stripMetadata: true,
    allowJpegFallback: true,
  },
};

function isValidPresetName(value: unknown): value is PresetName {
  return (
    isString(value) &&
    (value === 'product' ||
      value === 'avatar' ||
      value === 'thumbnail' ||
      value === 'document')
  );
}

function sanitizePositiveInt(
  value: number | undefined,
  fallback: number,
): number {
  if (!isFiniteNumber(value) || value <= 0) {
    return fallback;
  }
  return Math.max(1, Math.floor(value));
}

function sanitizeQuality(value: number | undefined, fallback: number): number {
  if (!isFiniteNumber(value)) {
    return fallback;
  }
  return Math.min(1.0, Math.max(0.1, value));
}

function sanitizeAspectRatio(
  value: number | undefined,
  fallback: number,
): number {
  if (!isFiniteNumber(value) || value < 1) {
    return fallback;
  }
  return value;
}

export function sanitizeOptimizerOptions(
  options?: OptimizerOptions,
  config?: OptimizerConfig,
): SanitizedOptimizerOptions {
  const preset: PresetName = isValidPresetName(options?.preset)
    ? options.preset
    : isValidPresetName(config?.preset)
      ? config.preset
      : DEFAULT_PRESET;

  const presetConfig = OPTIMIZER_PRESETS[preset];

  const rawMaxDimension = sanitizePositiveInt(
    options?.maxDimension,
    presetConfig.maxDimension,
  );
  // Clamp output dimension to [16, 16383] (WebP hard spec ceiling).
  const maxDimension = Math.min(
    MAX_OUTPUT_DIMENSION,
    Math.max(MIN_OUTPUT_DIMENSION, rawMaxDimension),
  );
  const quality = sanitizeQuality(options?.quality, presetConfig.quality);
  const jpegQuality = sanitizeQuality(
    options?.quality,
    presetConfig.jpegQuality,
  );
  const stripMetadata = isBoolean(options?.stripMetadata)
    ? options.stripMetadata
    : presetConfig.stripMetadata;
  const allowJpegFallback = isBoolean(options?.allowJpegFallback)
    ? options.allowJpegFallback
    : presetConfig.allowJpegFallback;

  const maxInputBytes = sanitizePositiveInt(
    options?.maxInputBytes,
    DEFAULT_MAX_INPUT_BYTES,
  );
  const maxDecodeDimension = sanitizePositiveInt(
    options?.maxDecodeDimension,
    DEFAULT_MAX_DECODE_DIMENSION,
  );
  const maxDecodePixels = sanitizePositiveInt(
    options?.maxDecodePixels,
    DEFAULT_MAX_DECODE_PIXELS,
  );
  const maxAspectRatio = sanitizeAspectRatio(
    options?.maxAspectRatio,
    DEFAULT_MAX_ASPECT_RATIO,
  );

  const rawTimeout = options?.timeoutMs ?? config?.timeoutMs;
  const timeoutMs = sanitizePositiveInt(rawTimeout, DEFAULT_TIMEOUT_MS);

  const wasmUrl = isNonEmptyStringAndNotWhitespace(options?.wasmUrl)
    ? options.wasmUrl.trim()
    : isNonEmptyStringAndNotWhitespace(config?.wasmUrl)
      ? config.wasmUrl.trim()
      : DEFAULT_WASM_URL;

  const wasmSimdUrl = isNonEmptyStringAndNotWhitespace(options?.wasmSimdUrl)
    ? options.wasmSimdUrl.trim()
    : isNonEmptyStringAndNotWhitespace(config?.wasmSimdUrl)
      ? config.wasmSimdUrl.trim()
      : DEFAULT_WASM_SIMD_URL;

  const loadWasm = options?.loadWasm ?? config?.loadWasm;

  return {
    preset,
    maxDimension,
    quality,
    jpegQuality,
    stripMetadata,
    allowJpegFallback,
    maxInputBytes,
    limits: {
      maxDecodeDimension,
      maxDecodePixels,
      maxAspectRatio,
    },
    timeoutMs,
    wasmUrl,
    wasmSimdUrl,
    loadWasm,
  };
}
