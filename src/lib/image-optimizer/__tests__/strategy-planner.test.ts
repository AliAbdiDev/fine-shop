// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { createDefaultCapabilities } from './fake-ports';
import { makeSparseLargeFile } from './fixtures';
import { OPTIMIZER_PRESETS, sanitizeOptimizerOptions } from '../core/presets';
import {
  computeStepDownDimensions,
  computeTargetDimensions,
  planOptimizationStrategy,
} from '../core/strategy-planner';

import type { DeviceTier, ImageInspection, PresetName } from '../types';

function makeInspection(
  overrides: Partial<ImageInspection> = {},
): ImageInspection {
  return {
    format: 'jpeg',
    mimeType: 'image/jpeg',
    claimedMimeType: 'image/jpeg',
    bytesInspected: 256,
    fileSize: 250_000,
    width: 2400,
    height: 1800,
    orientedWidth: 2400,
    orientedHeight: 1800,
    orientation: 1,
    hasAlpha: false,
    isAnimated: false,
    isProgressive: false,
    hasMetadata: true,
    hasExif: true,
    hasIcc: false,
    hasXmp: false,
    colorSpace: 'srgb',
    unreadable: false,
    ...overrides,
  };
}

describe('strategy-planner', () => {
  describe('presets and device tiers', () => {
    it.each<{
      preset: PresetName;
      expectedMaxDim: number;
      expectedQuality: number;
    }>([
      { preset: 'product', expectedMaxDim: 1600, expectedQuality: 82 },
      { preset: 'avatar', expectedMaxDim: 512, expectedQuality: 80 },
      { preset: 'thumbnail', expectedMaxDim: 400, expectedQuality: 75 },
      { preset: 'document', expectedMaxDim: 2048, expectedQuality: 88 },
    ])(
      'applies preset $preset config and single-pass WebP options (target_size=0, pass=1)',
      ({ preset, expectedMaxDim, expectedQuality }) => {
        const file = makeSparseLargeFile('photo.jpg', 500_000, 'image/jpeg');
        const options = sanitizeOptimizerOptions({ preset });
        const caps = createDefaultCapabilities({ deviceTier: 'high' });

        const strategy = planOptimizationStrategy({
          file,
          inspection: makeInspection({ width: 3200, height: 2400, orientedWidth: 3200, orientedHeight: 2400 }),
          options,
          capabilities: caps,
        });

        expect(strategy.preset).toBe(preset);
        expect(strategy.effectiveMaxDimension).toBe(expectedMaxDim);
        expect(strategy.targetWidth).toBe(expectedMaxDim);
        expect(strategy.webpEncodeOptions).toEqual({
          quality: expectedQuality,
          target_size: 0,
          pass: 1,
          lossless: 0,
          method: 4,
          low_memory: 0,
        });
      },
    );

    it.each<{
      tier: DeviceTier;
      requestedMaxDim: number;
      expectedEffectiveMaxDim: number;
      expectedMethod: number;
      expectedLowMemory: 0 | 1;
    }>([
      {
        tier: 'low',
        requestedMaxDim: 2048,
        expectedEffectiveMaxDim: 1280,
        expectedMethod: 2,
        expectedLowMemory: 1,
      },
      {
        tier: 'mid',
        requestedMaxDim: 2400,
        expectedEffectiveMaxDim: 2048,
        expectedMethod: 3,
        expectedLowMemory: 0,
      },
      {
        tier: 'high',
        requestedMaxDim: 2400,
        expectedEffectiveMaxDim: 2400,
        expectedMethod: 4,
        expectedLowMemory: 0,
      },
    ])(
      'adapts max dimension and WASM settings for $tier device tier',
      ({
        tier,
        requestedMaxDim,
        expectedEffectiveMaxDim,
        expectedMethod,
        expectedLowMemory,
      }) => {
        const file = makeSparseLargeFile('photo.jpg', 500_000, 'image/jpeg');
        const options = sanitizeOptimizerOptions({ maxDimension: requestedMaxDim });
        const caps = createDefaultCapabilities({ deviceTier: tier });

        const strategy = planOptimizationStrategy({
          file,
          inspection: makeInspection({ width: 3000, height: 2000, orientedWidth: 3000, orientedHeight: 2000 }),
          options,
          capabilities: caps,
        });

        expect(strategy.effectiveMaxDimension).toBe(expectedEffectiveMaxDim);
        expect(strategy.webpEncodeOptions.method).toBe(expectedMethod);
        expect(strategy.webpEncodeOptions.low_memory).toBe(expectedLowMemory);
      },
    );
  });

  describe('step-down resize calculation', () => {
    it('returns no intermediate steps when scale factor >= 0.5', () => {
      const target = computeTargetDimensions(1600, 1200, 1000);
      expect(target).toEqual({ width: 1000, height: 750 });
      expect(
        computeStepDownDimensions(1600, 1200, target.width, target.height),
      ).toEqual([]);
    });

    it('emits 50% intermediate steps capped at max 3 and never undershoots target', () => {
      // 4000x3000 -> 400x300: 2000x1500, 1000x750, 500x375 (3 steps)
      const steps = computeStepDownDimensions(4000, 3000, 400, 300);
      expect(steps).toEqual([
        { width: 2000, height: 1500 },
        { width: 1000, height: 750 },
        { width: 500, height: 375 },
      ]);
      expect(steps.length).toBeLessThanOrEqual(3);

      // Extreme aspect ratio ensuring clamp >= target and >= 1px
      const narrowSteps = computeStepDownDimensions(4000, 200, 200, 10);
      expect(narrowSteps.length).toBeLessThanOrEqual(3);
      for (const step of narrowSteps) {
        expect(step.width).toBeGreaterThanOrEqual(200);
        expect(step.height).toBeGreaterThanOrEqual(10);
      }
    });

    it('caps intermediate steps at 3 even for huge scale ratios', () => {
      const steps = computeStepDownDimensions(4096, 4096, 128, 128);
      expect(steps).toEqual([
        { width: 2048, height: 2048 },
        { width: 1024, height: 1024 },
        { width: 512, height: 512 },
      ]);
    });

    it('clamps intermediate step-down canvases for 16MP-50MP photos under Safari 16MP / 4096px and low-tier 4MP', () => {
      const cases = [
        { srcW: 4624, srcH: 3468, tier: 'mid' as const, maxEdge: 4096, maxPixels: 16_000_000 },
        { srcW: 6000, srcH: 4000, tier: 'mid' as const, maxEdge: 4096, maxPixels: 16_000_000 },
        { srcW: 8064, srcH: 6048, tier: 'mid' as const, maxEdge: 4096, maxPixels: 16_000_000 },
        { srcW: 10_000, srcH: 5_000, tier: 'high' as const, maxEdge: 4096, maxPixels: 16_000_000 },
        { srcW: 6000, srcH: 4000, tier: 'low' as const, maxEdge: 4096, maxPixels: 4_000_000 },
      ];

      for (const c of cases) {
        const target = computeTargetDimensions(c.srcW, c.srcH, 1600, c.tier);
        const steps = computeStepDownDimensions(
          c.srcW,
          c.srcH,
          target.width,
          target.height,
          c.tier,
        );
        expect(Math.max(target.width, target.height)).toBeLessThanOrEqual(c.maxEdge);
        expect(target.width * target.height).toBeLessThanOrEqual(c.maxPixels);
        for (const step of steps) {
          expect(Math.max(step.width, step.height)).toBeLessThanOrEqual(c.maxEdge);
          expect(step.width * step.height).toBeLessThanOrEqual(c.maxPixels);
        }
      }
    });
  });

  describe('color space, skip rules, and No-Silent-PNG fallback', () => {
    it('flags convertToSrgb only when inspection colorSpace is display-p3', () => {
      const file = makeSparseLargeFile('p3.jpg', 300_000, 'image/jpeg');
      const options = sanitizeOptimizerOptions();
      const caps = createDefaultCapabilities();

      const p3Strategy = planOptimizationStrategy({
        file,
        inspection: makeInspection({ colorSpace: 'display-p3' }),
        options,
        capabilities: caps,
      });
      expect(p3Strategy.convertToSrgb).toBe(true);
      expect(p3Strategy.preferWasm).toBe(true);

      const srgbStrategy = planOptimizationStrategy({
        file,
        inspection: makeInspection({ colorSpace: 'srgb' }),
        options,
        capabilities: caps,
      });
      expect(srgbStrategy.convertToSrgb).toBe(false);
    });

    it('skips already-optimized WebP only when within dim, <= maxOutputBytes, and no metadata strip needed', () => {
      const options = sanitizeOptimizerOptions({ preset: 'product' });
      const caps = createDefaultCapabilities();
      const smallSize = OPTIMIZER_PRESETS.product.maxOutputBytes;

      const cleanSmallWebp = makeSparseLargeFile('ok.webp', smallSize, 'image/webp');
      expect(
        planOptimizationStrategy({
          file: cleanSmallWebp,
          inspection: makeInspection({
            format: 'webp',
            mimeType: 'image/webp',
            width: 800,
            height: 600,
            orientedWidth: 800,
            orientedHeight: 600,
            hasMetadata: false,
          }),
          options,
          capabilities: caps,
        }).skipReason,
      ).toBe('ALREADY_OPTIMIZED');

      // With metadata and stripMetadata=true -> must NOT skip
      expect(
        planOptimizationStrategy({
          file: cleanSmallWebp,
          inspection: makeInspection({
            format: 'webp',
            mimeType: 'image/webp',
            width: 800,
            height: 600,
            orientedWidth: 800,
            orientedHeight: 600,
            hasMetadata: true,
          }),
          options,
          capabilities: caps,
        }).skipReason,
      ).toBeNull();

      // Exceeding maxOutputBytes -> must NOT skip
      const oversizedWebp = makeSparseLargeFile(
        'big.webp',
        smallSize + 1,
        'image/webp',
      );
      expect(
        planOptimizationStrategy({
          file: oversizedWebp,
          inspection: makeInspection({
            format: 'webp',
            mimeType: 'image/webp',
            width: 800,
            height: 600,
            orientedWidth: 800,
            orientedHeight: 600,
            hasMetadata: false,
          }),
          options,
          capabilities: caps,
        }).skipReason,
      ).toBeNull();
    });

    it('applies GENERATION_LOSS_GUARD for small clean JPEGs <= 35KB within maxDimension', () => {
      const smallJpeg = makeSparseLargeFile('tiny.jpg', 35_000, 'image/jpeg');
      const options = sanitizeOptimizerOptions({ preset: 'product' });
      const caps = createDefaultCapabilities();

      const res = planOptimizationStrategy({
        file: smallJpeg,
        inspection: makeInspection({
          format: 'jpeg',
          width: 600,
          height: 400,
          orientedWidth: 600,
          orientedHeight: 400,
          hasMetadata: false,
        }),
        options,
        capabilities: caps,
      });
      expect(res.skipReason).toBe('GENERATION_LOSS_GUARD');
    });

    it('enforces No-Silent-PNG + JPEG fallback when neither worker nor main WebP is viable', () => {
      const capsNoWebp = createDefaultCapabilities({
        supportsWorker: false,
        supportsNativeWebpWorker: false,
        supportsNativeWebpMain: false,
        supportsWasm: false,
      });

      const opaqueFile = makeSparseLargeFile('opaque.png', 200_000, 'image/png');
      const opaqueStrategy = planOptimizationStrategy({
        file: opaqueFile,
        inspection: makeInspection({
          format: 'png',
          mimeType: 'image/png',
          hasAlpha: false,
        }),
        options: sanitizeOptimizerOptions({ allowJpegFallback: true }),
        capabilities: capsNoWebp,
      });
      expect(opaqueStrategy.targetMimeType).toBe('image/jpeg');
      expect(opaqueStrategy.fallbackReason).toBeNull();

      // Transparent image must NOT fall back to JPEG or silent PNG
      const alphaFile = makeSparseLargeFile('alpha.png', 200_000, 'image/png');
      const alphaStrategy = planOptimizationStrategy({
        file: alphaFile,
        inspection: makeInspection({
          format: 'png',
          mimeType: 'image/png',
          hasAlpha: true,
        }),
        options: sanitizeOptimizerOptions({ allowJpegFallback: true }),
        capabilities: capsNoWebp,
      });
      expect(alphaStrategy.fallbackReason).toBe('SILENT_PNG_PREVENTED');

      // Opaque image with allowJpegFallback: false -> SILENT_PNG_PREVENTED
      const disallowedStrategy = planOptimizationStrategy({
        file: opaqueFile,
        inspection: makeInspection({
          format: 'png',
          mimeType: 'image/png',
          hasAlpha: false,
        }),
        options: sanitizeOptimizerOptions({ allowJpegFallback: false }),
        capabilities: capsNoWebp,
      });
      expect(disallowedStrategy.fallbackReason).toBe('SILENT_PNG_PREVENTED');
    });
  });
});
