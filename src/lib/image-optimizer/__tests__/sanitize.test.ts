// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { FakeFileSliceReader } from './fake-ports';
import {
  buildHtmlBytes,
  buildJpegBytes,
  buildPngBytes,
  buildSilentPngPayload,
  buildSvgBytes,
  buildWebpBytes,
  makeFile,
  makeSparseLargeFile,
} from './fixtures';
import { inspectImageBytes } from '../core/binary-inspector';
import { sanitizeOptimizerOptions } from '../core/presets';
import {
  HARD_MAX_WEBP_DIMENSION,
  resolveEffectiveInputLimits,
  validateCanvasDimensions,
  validateDimensions,
  validatePreDecode,
  verifyEncodedMagicBytes,
} from '../core/sanitize';

import type { DimensionLimits, ImageInspection } from '../types';

const DEFAULT_LIMITS: DimensionLimits = {
  maxDecodeDimension: 4096,
  maxDecodePixels: 16_777_216,
  maxAspectRatio: 20,
};

function makeBaseInspection(
  overrides: Partial<ImageInspection> = {},
): ImageInspection {
  return {
    format: 'jpeg',
    mimeType: 'image/jpeg',
    claimedMimeType: 'image/jpeg',
    bytesInspected: 128,
    fileSize: 1024,
    width: 800,
    height: 600,
    orientedWidth: 800,
    orientedHeight: 600,
    orientation: 1,
    hasAlpha: false,
    isAnimated: false,
    isProgressive: false,
    hasMetadata: false,
    hasExif: false,
    hasIcc: false,
    hasXmp: false,
    colorSpace: 'unknown',
    unreadable: false,
    ...overrides,
  };
}

describe('sanitize & validation guards', () => {
  describe('validatePreDecode', () => {
    const sanitized = sanitizeOptimizerOptions();

    it('rejects 0-byte files with INVALID_IMAGE', () => {
      const file = makeFile(new Uint8Array(0), 'empty.jpg', 'image/jpeg');
      const inspection = makeBaseInspection({
        format: 'unknown',
        mimeType: 'application/octet-stream',
        fileSize: 0,
        bytesInspected: 0,
        width: null,
        height: null,
        orientedWidth: null,
        orientedHeight: null,
      });

      expect(validatePreDecode(file, inspection, sanitized)).toEqual({
        ok: false,
        outcome: 'fallback',
        reason: 'INVALID_IMAGE',
      });
    });

    it('rejects unreadable files with FILE_UNREADABLE', () => {
      const file = makeFile(new Uint8Array([1, 2, 3]), 'locked.jpg', 'image/jpeg');
      const inspection = makeBaseInspection({ unreadable: true });

      expect(validatePreDecode(file, inspection, sanitized)).toEqual({
        ok: false,
        outcome: 'fallback',
        reason: 'FILE_UNREADABLE',
      });
    });

    it('rejects files exceeding maxInputBytes with IMAGE_TOO_LARGE', () => {
      const customOpts = sanitizeOptimizerOptions({ maxInputBytes: 1024 });
      const file = makeSparseLargeFile('huge.jpg', 2048, 'image/jpeg');
      const inspection = makeBaseInspection({ fileSize: 2048 });

      expect(validatePreDecode(file, inspection, customOpts)).toEqual({
        ok: false,
        outcome: 'fallback',
        reason: 'IMAGE_TOO_LARGE',
      });
    });

    it('detects lying MIME / extensions via binary inspection before validation', async () => {
      const reader = new FakeFileSliceReader();

      // SVG disguised as .jpg with image/jpeg MIME -> caught as VECTOR_SVG skip
      const disguisedSvg = makeFile(
        buildSvgBytes({ xmlProlog: true }),
        'photo.jpg',
        'image/jpeg',
      );
      const svgInspection = await inspectImageBytes(disguisedSvg, reader);
      expect(svgInspection.format).toBe('svg');
      expect(validatePreDecode(disguisedSvg, svgInspection, sanitized)).toEqual({
        ok: false,
        outcome: 'skipped',
        reason: 'VECTOR_SVG',
      });

      // PNG disguised as .jpg -> detected accurately as png
      const disguisedPng = makeFile(
        buildPngBytes({ width: 500, height: 500, colorType: 6 }),
        'photo.jpg',
        'image/jpeg',
      );
      const pngInspection = await inspectImageBytes(disguisedPng, reader);
      expect(pngInspection.format).toBe('png');
      expect(pngInspection.hasAlpha).toBe(true);
      expect(validatePreDecode(disguisedPng, pngInspection, sanitized)).toEqual({
        ok: true,
      });

      // HTML disguised as .png with image/png MIME -> rejected as INVALID_IMAGE
      const disguisedHtml = makeFile(
        buildHtmlBytes(),
        'payload.png',
        'image/png',
      );
      const htmlInspection = await inspectImageBytes(disguisedHtml, reader);
      expect(htmlInspection.format).toBe('unknown');
      expect(validatePreDecode(disguisedHtml, htmlInspection, sanitized)).toEqual({
        ok: false,
        outcome: 'fallback',
        reason: 'INVALID_IMAGE',
      });
    });

    it('skips animated images with ANIMATED_IMAGE', () => {
      const file = makeFile(new Uint8Array(64), 'anim.gif', 'image/gif');
      const inspection = makeBaseInspection({
        format: 'gif',
        mimeType: 'image/gif',
        isAnimated: true,
      });

      expect(validatePreDecode(file, inspection, sanitized)).toEqual({
        ok: false,
        outcome: 'skipped',
        reason: 'ANIMATED_IMAGE',
      });
    });
  });

  describe('validateDimensions (pre-decode & post-decode trap)', () => {
    it.each<{
      label: string;
      width: number;
      height: number;
      limits?: DimensionLimits;
      expected: ReturnType<typeof validateDimensions>;
    }>([
      {
        label: 'accepts valid 1x1 image',
        width: 1,
        height: 1,
        expected: { ok: true },
      },
      {
        label: 'rejects 0 width (< 1px) as INVALID_IMAGE',
        width: 0,
        height: 100,
        expected: { ok: false, reason: 'INVALID_IMAGE' },
      },
      {
        label: 'rejects negative height as INVALID_IMAGE',
        width: 100,
        height: -1,
        expected: { ok: false, reason: 'INVALID_IMAGE' },
      },
      {
        label: 'rejects NaN / Infinity dimensions as INVALID_IMAGE',
        width: Number.NaN,
        height: Number.POSITIVE_INFINITY,
        expected: { ok: false, reason: 'INVALID_IMAGE' },
      },
      {
        label: 'accepts exact 4096x4096 (16MP) Safari ceiling',
        width: 4096,
        height: 4096,
        expected: { ok: true },
      },
      {
        label: 'rejects 4097px edge cap as IMAGE_TOO_LARGE',
        width: 4097,
        height: 1000,
        expected: { ok: false, reason: 'IMAGE_TOO_LARGE' },
      },
      {
        label: 'rejects > 16MP Safari pixel cap even when edges <= 4096',
        width: 4096,
        height: 4096,
        limits: {
          maxDecodeDimension: 4096,
          maxDecodePixels: 16_777_215,
          maxAspectRatio: 20,
        },
        expected: { ok: false, reason: 'IMAGE_TOO_LARGE' },
      },
      {
        label: 'allows up to 16383px hard WebP cap when limits are raised and area fits',
        width: HARD_MAX_WEBP_DIMENSION,
        height: 900,
        limits: {
          maxDecodeDimension: 20_000,
          maxDecodePixels: 16_777_216,
          maxAspectRatio: 20,
        },
        expected: { ok: true },
      },
      {
        label: 'enforces 16383px hard WebP cap even when maxDecodeDimension is higher',
        width: HARD_MAX_WEBP_DIMENSION + 1,
        height: 1000,
        limits: {
          maxDecodeDimension: 20_000,
          maxDecodePixels: 50_000_000,
          maxAspectRatio: 20,
        },
        expected: { ok: false, reason: 'IMAGE_TOO_LARGE' },
      },
      {
        label: 'accepts exact 20:1 aspect ratio',
        width: 2000,
        height: 100,
        expected: { ok: true },
      },
      {
        label: 'rejects extreme > 20:1 horizontal aspect ratio',
        width: 2001,
        height: 100,
        expected: { ok: false, reason: 'IMAGE_TOO_LARGE' },
      },
      {
        label: 'rejects extreme > 20:1 vertical aspect ratio',
        width: 100,
        height: 2001,
        expected: { ok: false, reason: 'IMAGE_TOO_LARGE' },
      },
    ])('$label', ({ width, height, limits, expected }) => {
      expect(validateDimensions(width, height, limits ?? DEFAULT_LIMITS)).toEqual(
        expected,
      );
    });

    it('catches post-decode dimension traps when header omits or underreports size', () => {
      // Simulated post-decode check after header had unknown/null dimensions
      const postDecodeCheck = validateDimensions(4500, 4500, DEFAULT_LIMITS);
      expect(postDecodeCheck).toEqual({
        ok: false,
        reason: 'IMAGE_TOO_LARGE',
      });
    });
  });

  describe('verifyEncodedMagicBytes (No-Silent-PNG check)', () => {
    it('accepts valid WebP RIFF....WEBP bytes for image/webp', () => {
      const webp = buildWebpBytes({ width: 100, height: 100 });
      expect(verifyEncodedMagicBytes(webp, 'image/webp')).toBe(true);
      expect(verifyEncodedMagicBytes(webp, 'image/jpeg')).toBe(false);
    });

    it('accepts valid JPEG FF D8 FF bytes for image/jpeg', () => {
      const jpeg = buildJpegBytes({ width: 100, height: 100 });
      expect(verifyEncodedMagicBytes(jpeg, 'image/jpeg')).toBe(true);
      expect(verifyEncodedMagicBytes(jpeg, 'image/webp')).toBe(false);
    });

    it('rejects silent PNG payload returned when image/webp or image/jpeg was requested', () => {
      const silentPng = buildSilentPngPayload(100, 100);
      expect(verifyEncodedMagicBytes(silentPng, 'image/webp')).toBe(false);
      expect(verifyEncodedMagicBytes(silentPng, 'image/jpeg')).toBe(false);
    });

    it('rejects truncated payloads', () => {
      expect(verifyEncodedMagicBytes(new Uint8Array(11), 'image/webp')).toBe(
        false,
      );
      expect(verifyEncodedMagicBytes(new Uint8Array(2), 'image/jpeg')).toBe(
        false,
      );
    });
  });

  describe('sanitizeOptimizerOptions', () => {
    it('clamps invalid numeric options (NaN, Infinity, negative, out-of-range quality)', () => {
      const sanitized = sanitizeOptimizerOptions({
        maxDimension: Number.NaN,
        quality: 5,
        maxInputBytes: -100,
        maxDecodeDimension: 0,
        maxDecodePixels: Number.POSITIVE_INFINITY,
        maxAspectRatio: 0.5,
        timeoutMs: -50,
      });

      expect(sanitized.maxDimension).toBe(1600);
      expect(sanitized.quality).toBe(1.0);
      expect(sanitized.maxInputBytes).toBe(50 * 1024 * 1024);
      expect(sanitized.limits.maxDecodeDimension).toBe(12_000);
      expect(sanitized.limits.maxDecodePixels).toBe(50_000_000);
      expect(sanitized.limits.maxAspectRatio).toBe(20);
      expect(sanitized.timeoutMs).toBe(20_000);

      const lowQuality = sanitizeOptimizerOptions({ quality: -2 });
      expect(lowQuality.quality).toBe(0.1);

      const clampedMin = sanitizeOptimizerOptions({ maxDimension: 4 });
      expect(clampedMin.maxDimension).toBe(16);

      const clampedMax = sanitizeOptimizerOptions({ maxDimension: 99_999 });
      expect(clampedMax.maxDimension).toBe(HARD_MAX_WEBP_DIMENSION);
    });
  });

  describe('separated input limits vs canvas limits', () => {
    it('enforces conservative 24MP / 6144px input limits on low tier while allowing 48MP on mid/high', () => {
      const defaults = sanitizeOptimizerOptions().limits;
      const lowLimits = resolveEffectiveInputLimits(defaults, 'low');
      const midLimits = resolveEffectiveInputLimits(defaults, 'mid');

      expect(lowLimits.maxDecodeDimension).toBe(6_144);
      expect(lowLimits.maxDecodePixels).toBe(24_000_000);
      expect(midLimits.maxDecodeDimension).toBe(12_000);
      expect(midLimits.maxDecodePixels).toBe(50_000_000);

      // 24MP DSLR accepted on low tier, 48MP iPhone rejected on low tier
      expect(validateDimensions(6000, 4000, lowLimits)).toEqual({ ok: true });
      expect(validateDimensions(8064, 6048, lowLimits)).toEqual({
        ok: false,
        reason: 'IMAGE_TOO_LARGE',
      });

      // 48MP iPhone accepted on mid/high tiers
      expect(validateDimensions(8064, 6048, midLimits)).toEqual({ ok: true });
      // True bomb rejected on all tiers
      expect(validateDimensions(10_000, 6_000, midLimits)).toEqual({
        ok: false,
        reason: 'IMAGE_TOO_LARGE',
      });
    });

    it('enforces Safari 16MP / 4096px edge canvas limit on mid/high and 4MP on low tier', () => {
      expect(validateCanvasDimensions(4000, 4000, 'mid')).toEqual({ ok: true });
      expect(validateCanvasDimensions(4096, 4096, 'mid')).toEqual({
        ok: false,
        reason: 'IMAGE_TOO_LARGE',
      });
      expect(validateCanvasDimensions(4097, 1000, 'high')).toEqual({
        ok: false,
        reason: 'IMAGE_TOO_LARGE',
      });
      expect(validateCanvasDimensions(2000, 2000, 'low')).toEqual({ ok: true });
      expect(validateCanvasDimensions(2500, 2000, 'low')).toEqual({
        ok: false,
        reason: 'IMAGE_TOO_LARGE',
      });
    });
  });
});
