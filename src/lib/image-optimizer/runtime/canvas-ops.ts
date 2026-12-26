import { validateDimensions } from '../core/sanitize';
import {
  computeStepDownDimensions,
  computeTargetDimensions,
} from '../core/strategy-planner';

import type {
  DimensionLimits,
  FallbackReason,
  ImageInspection,
  OptimizationStrategy,
} from '../types';

export type AnyCanvas2D = OffscreenCanvas | HTMLCanvasElement;
export type AnyContext2D =
  | OffscreenCanvasRenderingContext2D
  | CanvasRenderingContext2D;

export type DecodeBitmapResult =
  | {
      readonly ok: true;
      readonly bitmap: ImageBitmap;
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly ok: false;
      readonly reason: FallbackReason;
      readonly message: string;
    };

export function mapDecodeFailureReason(
  inspection: ImageInspection,
): FallbackReason {
  if (inspection.format === 'heic') {
    return 'HEIC_UNSUPPORTED';
  }
  if (inspection.format === 'avif' || inspection.format === 'bmp') {
    return 'UNSUPPORTED_FORMAT';
  }
  return 'DECODE_FAILED';
}

export async function decodeImageBitmapStrict(
  blob: Blob,
  inspection: ImageInspection,
  limits: DimensionLimits,
): Promise<DecodeBitmapResult> {
  if (typeof createImageBitmap !== 'function') {
    return {
      ok: false,
      reason: 'DECODE_FAILED',
      message: 'createImageBitmap is not available',
    };
  }

  let bitmap: ImageBitmap;
  try {
    // Request EXIF-oriented decode with zero resize/crop options to avoid decoder bugs.
    try {
      bitmap = await createImageBitmap(blob, {
        imageOrientation: 'from-image',
      });
    } catch {
      bitmap = await createImageBitmap(blob);
    }
  } catch (error) {
    return {
      ok: false,
      reason: mapDecodeFailureReason(inspection),
      message:
        error instanceof Error ? error.message : 'createImageBitmap failed',
    };
  }

  const width = bitmap.width;
  const height = bitmap.height;
  const dimCheck = validateDimensions(width, height, limits);

  if (!dimCheck.ok) {
    try {
      bitmap.close();
    } catch {
      // Ignore bitmap close failures.
    }
    return {
      ok: false,
      reason: dimCheck.reason,
      message: `Decoded dimensions ${width}x${height} failed validation`,
    };
  }

  return {
    ok: true,
    bitmap,
    width,
    height,
  };
}

export function get2dContextWithSrgbFallback(
  canvas: AnyCanvas2D,
  options: {
    readonly willReadFrequently: boolean;
    readonly convertToSrgb: boolean;
  },
): AnyContext2D | null {
  const baseOpts: CanvasRenderingContext2DSettings = {};
  if (options.willReadFrequently) {
    baseOpts.willReadFrequently = true;
  }

  const attemptGet = (
    settings: CanvasRenderingContext2DSettings,
  ): AnyContext2D | null => {
    const hasKeys =
      settings.willReadFrequently === true ||
      settings.colorSpace !== undefined;

    if (
      typeof OffscreenCanvas !== 'undefined' &&
      canvas instanceof OffscreenCanvas
    ) {
      return hasKeys
        ? canvas.getContext('2d', settings)
        : canvas.getContext('2d');
    }
    if (
      typeof HTMLCanvasElement !== 'undefined' &&
      canvas instanceof HTMLCanvasElement
    ) {
      return hasKeys
        ? canvas.getContext('2d', settings)
        : canvas.getContext('2d');
    }
    return null;
  };

  if (options.convertToSrgb) {
    try {
      const ctx = attemptGet({ ...baseOpts, colorSpace: 'srgb' });
      if (ctx) {
        return ctx;
      }
    } catch {
      // Fall through to retry without colorSpace option on unsupported browsers.
    }
  }

  try {
    return attemptGet(baseOpts);
  } catch {
    return null;
  }
}

export function releaseCanvasMemory(canvas: AnyCanvas2D): void {
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore cleanup errors on already-released canvases.
  }
}

export interface RenderStepDownParams<TCanvas extends AnyCanvas2D> {
  readonly source: CanvasImageSource;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly strategy: OptimizationStrategy;
  readonly createCanvas: (width: number, height: number) => TCanvas;
  readonly willReadFrequentlyDestination: boolean;
  readonly beforeStep?: () => Promise<void>;
}

export interface RenderStepDownOutput<TCanvas extends AnyCanvas2D> {
  readonly canvas: TCanvas;
  readonly ctx: AnyContext2D;
  readonly width: number;
  readonly height: number;
}

export async function renderWithStepDown<TCanvas extends AnyCanvas2D>(
  params: RenderStepDownParams<TCanvas>,
): Promise<RenderStepDownOutput<TCanvas>> {
  const {
    source,
    sourceWidth,
    sourceHeight,
    strategy,
    createCanvas,
    willReadFrequentlyDestination,
    beforeStep,
  } = params;

  const target = computeTargetDimensions(
    sourceWidth,
    sourceHeight,
    strategy.effectiveMaxDimension,
    strategy.deviceTier,
  );
  const steps = computeStepDownDimensions(
    sourceWidth,
    sourceHeight,
    target.width,
    target.height,
    strategy.deviceTier,
  );

  const createdCanvases: TCanvas[] = [];

  try {
    let currentSource: CanvasImageSource = source;
    let currentCanvasToFree: TCanvas | null = null;

    for (const step of steps) {
      if (beforeStep) {
        await beforeStep();
      }

      const stepCanvas = createCanvas(step.width, step.height);
      createdCanvases.push(stepCanvas);

      // Intermediate step-down canvases must never set willReadFrequently.
      const stepCtx = get2dContextWithSrgbFallback(stepCanvas, {
        willReadFrequently: false,
        convertToSrgb: strategy.convertToSrgb,
      });
      if (!stepCtx) {
        throw new Error('Failed to acquire 2D context for intermediate step canvas');
      }

      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = 'high';
      stepCtx.drawImage(currentSource, 0, 0, step.width, step.height);

      if (currentCanvasToFree) {
        releaseCanvasMemory(currentCanvasToFree);
      }

      currentSource = stepCanvas;
      currentCanvasToFree = stepCanvas;
    }

    if (beforeStep) {
      await beforeStep();
    }

    const destinationCanvas = createCanvas(target.width, target.height);
    createdCanvases.push(destinationCanvas);

    // willReadFrequently is passed strictly on the final WASM getImageData canvas.
    const destCtx = get2dContextWithSrgbFallback(destinationCanvas, {
      willReadFrequently: willReadFrequentlyDestination,
      convertToSrgb: strategy.convertToSrgb,
    });
    if (!destCtx) {
      throw new Error('Failed to acquire 2D context for destination canvas');
    }

    destCtx.imageSmoothingEnabled = true;
    destCtx.imageSmoothingQuality = 'high';
    if (strategy.targetMimeType === 'image/jpeg') {
      // Fill opaque background defensively so undetected alpha never turns solid black.
      destCtx.fillStyle = '#ffffff';
      destCtx.fillRect(0, 0, target.width, target.height);
    }
    destCtx.drawImage(currentSource, 0, 0, target.width, target.height);

    if (currentCanvasToFree) {
      releaseCanvasMemory(currentCanvasToFree);
    }

    return {
      canvas: destinationCanvas,
      ctx: destCtx,
      width: target.width,
      height: target.height,
    };
  } catch (error) {
    for (const canvas of createdCanvases) {
      releaseCanvasMemory(canvas);
    }
    throw error;
  }
}
