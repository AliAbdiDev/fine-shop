// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  INVALID_IMAGE_CONTENT_MESSAGE,
  OPTIMIZATION_FALLBACK_MESSAGES,
  OPTIMIZATION_SKIPPED_MESSAGES,
  SVG_NOT_ALLOWED_MESSAGE,
  formatOptimizationSavingsPercent,
  getOptimizationUxFeedback,
  getPreUploadRejectionError,
  isSvgFileHint,
  shouldOptimizeSelectedFile,
} from "./useOptimizedImageUpload";
import {
  shouldEnableWaveAnimation,
  type WaveAnimationSignals,
} from "./wave-animation";

import type {
  FallbackReason,
  ImageInspection,
  OptimizeResult,
  SkippedReason,
} from "@/lib/image-optimizer";

const BASE_INSPECTION: ImageInspection = {
  format: "jpeg",
  mimeType: "image/jpeg",
  claimedMimeType: "image/jpeg",
  bytesInspected: 64,
  fileSize: 1000,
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
  colorSpace: "srgb",
  unreadable: false,
};

function makeFile(name: string, type: string, size = 1000): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("useOptimizedImageUpload helpers", () => {
  it("computes optimization savings percentage safely", () => {
    expect(formatOptimizationSavingsPercent(0, 0)).toBe(0);
    expect(formatOptimizationSavingsPercent(1000, 1000)).toBe(0);
    expect(formatOptimizationSavingsPercent(1000, 1200)).toBe(0);
    expect(formatOptimizationSavingsPercent(1000, 999)).toBe(1);
    expect(formatOptimizationSavingsPercent(1000, 350)).toBe(65);
  });

  it("formats Persian UX feedback for optimized WebP and JPEG fallback outputs", () => {
    const webpResult: OptimizeResult = {
      status: "optimized",
      file: makeFile("shoe.webp", "image/webp", 400),
      format: "image/webp",
      reason: null,
      inspection: BASE_INSPECTION,
      metrics: {
        originalBytes: 1000,
        optimizedBytes: 400,
        bytesSaved: 600,
        compressionRatio: 0.4,
        originalWidth: 800,
        originalHeight: 600,
        outputWidth: 800,
        outputHeight: 600,
        durationMs: 25,
        executionPath: "worker-canvas",
        deviceTier: "high",
        metadataStripped: true,
        usedJpegFallback: false,
        degradedReason: null,
      },
    };

    const webpFeedback = getOptimizationUxFeedback(webpResult);
    expect(webpFeedback.phase).toBe("optimized");
    expect(webpFeedback.tone).toBe("success");
    expect(webpFeedback.message).toContain("۶۰%");

    const jpegResult: OptimizeResult = {
      ...webpResult,
      file: makeFile("shoe.jpg", "image/jpeg", 500),
      format: "image/jpeg",
      metrics: {
        ...webpResult.metrics,
        optimizedBytes: 500,
        bytesSaved: 500,
        compressionRatio: 0.5,
        usedJpegFallback: true,
      },
    };

    const jpegFeedback = getOptimizationUxFeedback(jpegResult);
    expect(jpegFeedback.phase).toBe("optimized");
    expect(jpegFeedback.tone).toBe("success");
    expect(jpegFeedback.message).toContain("JPEG");
    expect(jpegFeedback.message).toContain("۵۰%");
  });

  it("maps every SkippedReason to a non-empty Persian UX message", () => {
    const reasons = Object.keys(
      OPTIMIZATION_SKIPPED_MESSAGES,
    ) as SkippedReason[];

    expect(reasons).toEqual([
      "ALREADY_OPTIMIZED",
      "ANIMATED_IMAGE",
      "VECTOR_SVG",
      "GENERATION_LOSS_GUARD",
      "BLOAT_GUARD",
    ]);

    for (const reason of reasons) {
      const result: OptimizeResult = {
        status: "skipped",
        file: makeFile("a.webp", "image/webp"),
        format: "image/webp",
        reason,
        inspection: BASE_INSPECTION,
        metrics: {
          originalBytes: 1000,
          optimizedBytes: 1000,
          bytesSaved: 0,
          compressionRatio: 1,
          originalWidth: 800,
          originalHeight: 600,
          outputWidth: 800,
          outputHeight: 600,
          durationMs: 1,
          executionPath: "passthrough",
          deviceTier: "mid",
          metadataStripped: false,
          usedJpegFallback: false,
          degradedReason: null,
        },
      };
      const feedback = getOptimizationUxFeedback(result);
      expect(feedback.phase).toBe("skipped");
      expect(feedback.message.trim().length).toBeGreaterThan(0);
    }
  });

  it("maps every FallbackReason to a non-empty Persian UX message", () => {
    const reasons = Object.keys(
      OPTIMIZATION_FALLBACK_MESSAGES,
    ) as FallbackReason[];

    expect(reasons).toHaveLength(17);

    for (const reason of reasons) {
      const result: OptimizeResult = {
        status: "fallback",
        file: makeFile("a.jpg", "image/jpeg"),
        format: "image/jpeg",
        reason,
        inspection: BASE_INSPECTION,
        metrics: {
          originalBytes: 1000,
          optimizedBytes: 1000,
          bytesSaved: 0,
          compressionRatio: 1,
          originalWidth: 800,
          originalHeight: 600,
          outputWidth: 800,
          outputHeight: 600,
          durationMs: 1,
          executionPath: "passthrough",
          deviceTier: "mid",
          metadataStripped: false,
          usedJpegFallback: false,
          degradedReason: reason,
        },
      };
      const feedback = getOptimizationUxFeedback(result);
      expect(feedback.phase).toBe("fallback");
      expect(feedback.message.trim().length).toBeGreaterThan(0);
    }
  });

  it("decides accurately when to run optimization for selected files", () => {
    expect(
      shouldOptimizeSelectedFile(makeFile("a.jpg", "image/jpeg"), "image/*"),
    ).toBe(true);
    expect(
      shouldOptimizeSelectedFile(makeFile("a.png", "image/png"), "image/*"),
    ).toBe(true);
    expect(
      shouldOptimizeSelectedFile(makeFile("a.jpg", ""), "image/*"),
    ).toBe(true);
    expect(
      shouldOptimizeSelectedFile(
        makeFile("doc.pdf", "application/pdf"),
        "image/*",
      ),
    ).toBe(false);
    expect(
      shouldOptimizeSelectedFile(
        makeFile("a.gif", "image/gif"),
        "image/jpeg,image/png",
      ),
    ).toBe(false);
  });

  it("rejects real and disguised SVGs as well as invalid binary payloads before upload", () => {
    expect(isSvgFileHint(makeFile("logo.svg", "image/svg+xml"))).toBe(true);
    expect(isSvgFileHint(makeFile("logo.SVG", ""))).toBe(true);
    expect(isSvgFileHint(makeFile("photo.png", "image/png"))).toBe(false);

    const baseMetrics = {
      originalBytes: 1000,
      optimizedBytes: 1000,
      bytesSaved: 0,
      compressionRatio: 1,
      originalWidth: 800,
      originalHeight: 600,
      outputWidth: 800,
      outputHeight: 600,
      durationMs: 1,
      executionPath: "passthrough" as const,
      deviceTier: "mid" as const,
      metadataStripped: false,
      usedJpegFallback: false,
      degradedReason: null,
    };

    const disguisedSvgResult: OptimizeResult = {
      status: "skipped",
      file: makeFile("fake.png", "image/png"),
      format: "image/svg+xml",
      reason: "VECTOR_SVG",
      inspection: { ...BASE_INSPECTION, format: "svg", mimeType: "image/svg+xml" },
      metrics: baseMetrics,
    };
    expect(getPreUploadRejectionError(disguisedSvgResult)).toBe(
      SVG_NOT_ALLOWED_MESSAGE,
    );

    const invalidResult: OptimizeResult = {
      status: "fallback",
      file: makeFile("evil.jpg", "image/jpeg"),
      format: "image/jpeg",
      reason: "INVALID_IMAGE",
      inspection: { ...BASE_INSPECTION, format: "unknown" },
      metrics: { ...baseMetrics, degradedReason: "INVALID_IMAGE" },
    };
    expect(getPreUploadRejectionError(invalidResult)).toBe(
      INVALID_IMAGE_CONTENT_MESSAGE,
    );

    const invalidInputResult: OptimizeResult = {
      ...invalidResult,
      reason: "INVALID_INPUT",
      metrics: { ...baseMetrics, degradedReason: "INVALID_INPUT" },
    };
    expect(getPreUploadRejectionError(invalidInputResult)).toBe(
      INVALID_IMAGE_CONTENT_MESSAGE,
    );

    const normalSkipped: OptimizeResult = {
      status: "skipped",
      file: makeFile("a.webp", "image/webp"),
      format: "image/webp",
      reason: "ALREADY_OPTIMIZED",
      inspection: { ...BASE_INSPECTION, format: "webp", mimeType: "image/webp" },
      metrics: baseMetrics,
    };
    expect(getPreUploadRejectionError(normalSkipped)).toBeNull();
  });
});

function makeWaveSignals(
  overrides: Partial<WaveAnimationSignals> = {},
): WaveAnimationSignals {
  return {
    isBrowser: true,
    disabled: false,
    isHidden: false,
    prefersReducedMotion: false,
    supportsMatchMedia: true,
    supportsTransform3d: true,
    saveData: false,
    effectiveType: "4g",
    deviceMemory: 8,
    hardwareConcurrency: 8,
    deviceTier: "high",
    ...overrides,
  };
}

describe("shouldEnableWaveAnimation", () => {
  it("enables animation on capable desktop and mobile browsers", () => {
    expect(shouldEnableWaveAnimation(makeWaveSignals())).toBe(true);
    // Safari / iOS omits deviceMemory
    expect(
      shouldEnableWaveAnimation(
        makeWaveSignals({
          deviceMemory: null,
          hardwareConcurrency: 6,
          deviceTier: "mid",
        }),
      ),
    ).toBe(true);
  });

  it.each<{ label: string; overrides: Partial<WaveAnimationSignals> }>([
    { label: "SSR environment", overrides: { isBrowser: false } },
    { label: "explicitly disabled", overrides: { disabled: true } },
    { label: "hidden tab", overrides: { isHidden: true } },
    {
      label: "prefers-reduced-motion",
      overrides: { prefersReducedMotion: true },
    },
    { label: "missing matchMedia", overrides: { supportsMatchMedia: false } },
    {
      label: "missing CSS transform3d support",
      overrides: { supportsTransform3d: false },
    },
    { label: "Data Saver enabled", overrides: { saveData: true } },
    { label: "slow-2g connection", overrides: { effectiveType: "slow-2g" } },
    { label: "2g connection", overrides: { effectiveType: "2g" } },
    { label: "low optimizer deviceTier", overrides: { deviceTier: "low" } },
    { label: "low RAM (<= 2GB)", overrides: { deviceMemory: 2 } },
    { label: "low CPU (<= 2 cores)", overrides: { hardwareConcurrency: 2 } },
    {
      label: "entry-level 3GB RAM + 4 cores",
      overrides: { deviceMemory: 3, hardwareConcurrency: 4 },
    },
  ])("disables wave animation when $label", ({ overrides }) => {
    expect(shouldEnableWaveAnimation(makeWaveSignals(overrides))).toBe(false);
  });
});
