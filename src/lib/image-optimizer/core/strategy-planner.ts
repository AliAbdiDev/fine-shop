import { isNull } from '@sindresorhus/is';

import { OPTIMIZER_PRESETS } from './presets';
import {
  resolveCanvasLimits,
  resolveEffectiveInputLimits,
  type CanvasLimits,
} from './sanitize';

import type {
  DeviceTier,
  FallbackReason,
  ImageInspection,
  OptimizationStrategy,
  SanitizedOptimizerOptions,
  SkippedReason,
  StepDownDimension,
  WebpEncodeOptions,
} from '../types';
import type { RuntimeCapabilities } from './ports';

const GENERATION_LOSS_JPEG_MAX_BYTES = 35_000;
const MAX_STEP_DOWN_INTERMEDIATE_STEPS = 3;

const TIER_WASM_METHOD: Record<DeviceTier, { method: number; low_memory: 0 | 1 }> = {
  low: { method: 2, low_memory: 1 },
  mid: { method: 3, low_memory: 0 },
  high: { method: 4, low_memory: 0 },
};

export function resolveEffectiveMaxDimension(
  requestedMaxDimension: number,
  deviceTier: DeviceTier,
): number {
  if (deviceTier === 'low') {
    return Math.min(requestedMaxDimension, 1280);
  }
  if (deviceTier === 'mid') {
    return Math.min(requestedMaxDimension, 2048);
  }
  return requestedMaxDimension;
}

function clampToCanvasLimits(
  width: number,
  height: number,
  canvasLimits: CanvasLimits,
): StepDownDimension {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const longestEdge = Math.max(safeW, safeH);
  const edgeScale =
    longestEdge > canvasLimits.maxEdge ? canvasLimits.maxEdge / longestEdge : 1;
  const pixels = safeW * safeH;
  const areaScale =
    pixels > canvasLimits.maxPixels
      ? Math.sqrt(canvasLimits.maxPixels / pixels)
      : 1;
  const scale = Math.min(1, edgeScale, areaScale);

  if (scale >= 1) {
    return { width: safeW, height: safeH };
  }

  // Floor prevents rounding above canvas maxEdge or Safari maxPixels ceilings.
  return {
    width: Math.max(1, Math.floor(safeW * scale)),
    height: Math.max(1, Math.floor(safeH * scale)),
  };
}

export function computeTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  effectiveMaxDimension: number,
  deviceTier?: DeviceTier,
): StepDownDimension {
  const longestEdge = Math.max(sourceWidth, sourceHeight);
  const scaled =
    longestEdge <= effectiveMaxDimension
      ? {
          width: Math.max(1, Math.round(sourceWidth)),
          height: Math.max(1, Math.round(sourceHeight)),
        }
      : {
          width: Math.max(
            1,
            Math.round(sourceWidth * (effectiveMaxDimension / longestEdge)),
          ),
          height: Math.max(
            1,
            Math.round(sourceHeight * (effectiveMaxDimension / longestEdge)),
          ),
        };

  if (deviceTier) {
    return clampToCanvasLimits(
      scaled.width,
      scaled.height,
      resolveCanvasLimits(deviceTier),
    );
  }

  return scaled;
}

export function computeStepDownDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  deviceTier?: DeviceTier,
): StepDownDimension[] {
  if (targetWidth >= sourceWidth && targetHeight >= sourceHeight) {
    return [];
  }

  const scaleX = targetWidth / sourceWidth;
  const scaleY = targetHeight / sourceHeight;
  if (scaleX >= 0.5 && scaleY >= 0.5) {
    return [];
  }

  const canvasLimits = deviceTier ? resolveCanvasLimits(deviceTier) : null;
  const steps: StepDownDimension[] = [];
  let curW = sourceWidth;
  let curH = sourceHeight;

  for (let i = 0; i < MAX_STEP_DOWN_INTERMEDIATE_STEPS; i++) {
    let nextW = Math.max(targetWidth, Math.max(1, Math.floor(curW / 2)));
    let nextH = Math.max(targetHeight, Math.max(1, Math.floor(curH / 2)));

    if (canvasLimits) {
      const clamped = clampToCanvasLimits(nextW, nextH, canvasLimits);
      nextW = Math.max(targetWidth, clamped.width);
      nextH = Math.max(targetHeight, clamped.height);
    }

    if (nextW === targetWidth && nextH === targetHeight) {
      break;
    }
    if (nextW === curW && nextH === curH) {
      break;
    }

    steps.push({ width: nextW, height: nextH });
    curW = nextW;
    curH = nextH;
  }

  return steps;
}

export function planOptimizationStrategy(params: {
  readonly file: File;
  readonly inspection: ImageInspection;
  readonly options: SanitizedOptimizerOptions;
  readonly capabilities: RuntimeCapabilities;
}): OptimizationStrategy {
  const { file, inspection, options, capabilities } = params;
  const presetConfig = OPTIMIZER_PRESETS[options.preset];
  const effectiveMaxDimension = resolveEffectiveMaxDimension(
    options.maxDimension,
    capabilities.deviceTier,
  );

  const sourceWidth = inspection.orientedWidth ?? inspection.width;
  const sourceHeight = inspection.orientedHeight ?? inspection.height;

  let targetWidth: number | null = null;
  let targetHeight: number | null = null;
  let stepDownDimensions: StepDownDimension[] = [];

  const effectiveInputLimits = resolveEffectiveInputLimits(
    options.limits,
    capabilities.deviceTier,
  );

  if (!isNull(sourceWidth) && !isNull(sourceHeight)) {
    const target = computeTargetDimensions(
      sourceWidth,
      sourceHeight,
      effectiveMaxDimension,
      capabilities.deviceTier,
    );
    targetWidth = target.width;
    targetHeight = target.height;
    stepDownDimensions = computeStepDownDimensions(
      sourceWidth,
      sourceHeight,
      target.width,
      target.height,
      capabilities.deviceTier,
    );
  }

  const withinEffectiveMaxDim =
    !isNull(sourceWidth) &&
    !isNull(sourceHeight) &&
    Math.max(sourceWidth, sourceHeight) <= effectiveMaxDimension;

  const needsMetadataStrip = options.stripMetadata && inspection.hasMetadata;

  let skipReason: SkippedReason | null = null;
  if (inspection.isAnimated) {
    skipReason = 'ANIMATED_IMAGE';
  } else if (inspection.format === 'svg') {
    skipReason = 'VECTOR_SVG';
  } else if (
    inspection.format === 'webp' &&
    withinEffectiveMaxDim &&
    !needsMetadataStrip &&
    file.size <= presetConfig.maxOutputBytes
  ) {
    skipReason = 'ALREADY_OPTIMIZED';
  } else if (
    inspection.format === 'jpeg' &&
    file.size <= GENERATION_LOSS_JPEG_MAX_BYTES &&
    withinEffectiveMaxDim &&
    !needsMetadataStrip
  ) {
    skipReason = 'GENERATION_LOSS_GUARD';
  }

  const wasmAvailable =
    capabilities.supportsWasm &&
    capabilities.permanentDowngradeReason !== 'WASM_DISABLED_LOCKDOWN' &&
    capabilities.permanentDowngradeReason !== 'CSP_BLOCKED';

  const workerWebpViable =
    capabilities.supportsWorker &&
    capabilities.permanentDowngradeReason !== 'CSP_BLOCKED' &&
    (capabilities.supportsNativeWebpWorker !== false || wasmAvailable);

  const mainWebpViable = capabilities.supportsNativeWebpMain !== false;

  let targetMimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  let fallbackReason: FallbackReason | null = null;

  if (isNull(skipReason) && !workerWebpViable && !mainWebpViable) {
    if (options.allowJpegFallback && !inspection.hasAlpha) {
      targetMimeType = 'image/jpeg';
    } else {
      fallbackReason = 'SILENT_PNG_PREVENTED';
    }
  }

  const preferWasm =
    wasmAvailable &&
    (capabilities.supportsNativeWebpWorker !== true ||
      capabilities.isSafariOrIOS ||
      inspection.colorSpace === 'display-p3');

  const tierWasm = TIER_WASM_METHOD[capabilities.deviceTier];
  const webpEncodeOptions: WebpEncodeOptions = {
    quality: Math.round(options.quality * 100),
    target_size: 0,
    pass: 1,
    lossless: 0,
    method: tierWasm.method,
    low_memory: tierWasm.low_memory,
  };

  return {
    preset: options.preset,
    deviceTier: capabilities.deviceTier,
    requestedMaxDimension: options.maxDimension,
    effectiveMaxDimension,
    targetWidth,
    targetHeight,
    stepDownDimensions,
    quality: options.quality,
    jpegQuality: options.jpegQuality,
    stripMetadata: options.stripMetadata,
    allowJpegFallback: options.allowJpegFallback,
    convertToSrgb: inspection.colorSpace === 'display-p3',
    preferWasm,
    targetMimeType,
    webpEncodeOptions,
    limits: effectiveInputLimits,
    skipReason,
    fallbackReason,
  };
}
