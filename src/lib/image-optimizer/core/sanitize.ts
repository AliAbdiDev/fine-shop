import { isFiniteNumber, isNull } from '@sindresorhus/is';

import {
  DEFAULT_MAX_CANVAS_EDGE,
  DEFAULT_MAX_CANVAS_PIXELS,
  LOW_TIER_MAX_CANVAS_PIXELS,
  LOW_TIER_MAX_DECODE_DIMENSION,
  LOW_TIER_MAX_DECODE_PIXELS,
} from './presets';

import type {
  DeviceTier,
  DimensionLimits,
  FallbackReason,
  ImageInspection,
  SanitizedOptimizerOptions,
  SkippedReason,
} from '../types';

export const HARD_MAX_WEBP_DIMENSION = 16_383;

export interface CanvasLimits {
  readonly maxEdge: number;
  readonly maxPixels: number;
}

export type DimensionValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'INVALID_IMAGE' | 'IMAGE_TOO_LARGE' };

export type PreDecodeValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly outcome: 'skipped'; readonly reason: SkippedReason }
  | { readonly ok: false; readonly outcome: 'fallback'; readonly reason: FallbackReason };

export function resolveEffectiveInputLimits(
  limits: DimensionLimits,
  deviceTier: DeviceTier,
): DimensionLimits {
  if (deviceTier === 'low') {
    return {
      maxDecodeDimension: Math.min(
        limits.maxDecodeDimension,
        LOW_TIER_MAX_DECODE_DIMENSION,
      ),
      maxDecodePixels: Math.min(
        limits.maxDecodePixels,
        LOW_TIER_MAX_DECODE_PIXELS,
      ),
      maxAspectRatio: limits.maxAspectRatio,
    };
  }
  return limits;
}

export function resolveCanvasLimits(deviceTier: DeviceTier): CanvasLimits {
  return {
    maxEdge: DEFAULT_MAX_CANVAS_EDGE,
    maxPixels:
      deviceTier === 'low'
        ? LOW_TIER_MAX_CANVAS_PIXELS
        : DEFAULT_MAX_CANVAS_PIXELS,
  };
}

export function validateCanvasDimensions(
  width: number,
  height: number,
  deviceTier: DeviceTier,
): DimensionValidationResult {
  if (!isFiniteNumber(width) || !isFiniteNumber(height) || width < 1 || height < 1) {
    return { ok: false, reason: 'INVALID_IMAGE' };
  }

  const canvasLimits = resolveCanvasLimits(deviceTier);
  if (Math.max(width, height) > canvasLimits.maxEdge) {
    return { ok: false, reason: 'IMAGE_TOO_LARGE' };
  }

  if (width * height > canvasLimits.maxPixels) {
    return { ok: false, reason: 'IMAGE_TOO_LARGE' };
  }

  return { ok: true };
}

export function validateDimensions(
  width: number,
  height: number,
  limits: DimensionLimits,
): DimensionValidationResult {
  if (!isFiniteNumber(width) || !isFiniteNumber(height) || width < 1 || height < 1) {
    return { ok: false, reason: 'INVALID_IMAGE' };
  }

  const maxAllowedEdge = Math.min(
    limits.maxDecodeDimension,
    HARD_MAX_WEBP_DIMENSION,
  );

  if (Math.max(width, height) > maxAllowedEdge) {
    return { ok: false, reason: 'IMAGE_TOO_LARGE' };
  }

  if (width * height > limits.maxDecodePixels) {
    return { ok: false, reason: 'IMAGE_TOO_LARGE' };
  }

  const aspectRatio = Math.max(width / height, height / width);
  if (aspectRatio > limits.maxAspectRatio) {
    return { ok: false, reason: 'IMAGE_TOO_LARGE' };
  }

  return { ok: true };
}

export function validatePreDecode(
  file: File,
  inspection: ImageInspection,
  options: SanitizedOptimizerOptions,
  effectiveLimits?: DimensionLimits,
): PreDecodeValidationResult {
  if (inspection.unreadable) {
    return { ok: false, outcome: 'fallback', reason: 'FILE_UNREADABLE' };
  }

  if (file.size === 0) {
    return { ok: false, outcome: 'fallback', reason: 'INVALID_IMAGE' };
  }

  if (file.size > options.maxInputBytes) {
    return { ok: false, outcome: 'fallback', reason: 'IMAGE_TOO_LARGE' };
  }

  if (inspection.format === 'svg') {
    return { ok: false, outcome: 'skipped', reason: 'VECTOR_SVG' };
  }

  if (inspection.format === 'unknown') {
    return { ok: false, outcome: 'fallback', reason: 'INVALID_IMAGE' };
  }

  if (inspection.isAnimated) {
    return { ok: false, outcome: 'skipped', reason: 'ANIMATED_IMAGE' };
  }

  const effectiveWidth = inspection.orientedWidth ?? inspection.width;
  const effectiveHeight = inspection.orientedHeight ?? inspection.height;

  if (!isNull(effectiveWidth) && !isNull(effectiveHeight)) {
    const dimResult = validateDimensions(
      effectiveWidth,
      effectiveHeight,
      effectiveLimits ?? options.limits,
    );
    if (!dimResult.ok) {
      return { ok: false, outcome: 'fallback', reason: dimResult.reason };
    }
  }

  return { ok: true };
}

export function verifyEncodedMagicBytes(
  bytes: Uint8Array,
  expectedMime: 'image/webp' | 'image/jpeg',
): boolean {
  if (expectedMime === 'image/webp') {
    if (bytes.byteLength < 12) {
      return false;
    }
    // Verify RIFF....WEBP header (rejects silent PNG or mismatched encoders).
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  if (bytes.byteLength < 3) {
    return false;
  }

  // Verify JPEG SOI + marker prefix (FF D8 FF).
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
