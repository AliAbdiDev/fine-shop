import { isNull } from '@sindresorhus/is';

import {
  decodeImageBitmapStrict,
  mapDecodeFailureReason,
  releaseCanvasMemory,
  renderWithStepDown,
} from './canvas-ops';
import { isBrowserEnvironment } from './device-tier';
import {
  validateDimensions,
  verifyEncodedMagicBytes,
} from '../core/sanitize';

import type {
  ClockPort,
  FallbackEncodeRequest,
  FallbackEncodeResponse,
  FallbackEncoderPort,
} from '../core/ports';
import type { DimensionLimits, FallbackReason, ImageInspection } from '../types';

class FallbackAbortedError extends Error {
  constructor() {
    super('Main-thread fallback aborted');
    this.name = 'FallbackAbortedError';
  }
}

type DecodedMainSource =
  | {
      readonly ok: true;
      readonly source: CanvasImageSource;
      readonly width: number;
      readonly height: number;
      readonly cleanup: () => void;
    }
  | {
      readonly ok: false;
      readonly reason: FallbackReason;
      readonly message: string;
    };

type CanvasToBlobOutcome =
  | { readonly ok: true; readonly bytes: Uint8Array }
  | { readonly ok: false; readonly reason: 'ABORTED' | 'TIMEOUT' | 'NULL_BLOB' | 'ENCODE_FAILED' };

function yieldToMain(clock: ClockPort): Promise<void> {
  return new Promise<void>((resolve) => {
    clock.setTimeout(resolve, 0);
  });
}

function safeProgress(
  onProgress: ((percent: number) => void) | undefined,
  percent: number,
): void {
  try {
    onProgress?.(percent);
  } catch {
    // Isolate caller progress callback errors.
  }
}

async function decodeWithHtmlImageElement(
  file: File,
  inspection: ImageInspection,
  limits: DimensionLimits,
  signal?: AbortSignal,
): Promise<DecodedMainSource> {
  if (
    typeof Image !== 'function' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return {
      ok: false,
      reason: 'RUNTIME_UNSUPPORTED',
      message: 'HTMLImageElement fallback is unavailable',
    };
  }

  const objectUrl = URL.createObjectURL(file);
  let cleanedUp = false;
  const revokeUrl = (): void => {
    if (!cleanedUp) {
      cleanedUp = true;
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore URL revocation errors.
      }
    }
  };

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new FallbackAbortedError());
        return;
      }

      const element = new Image();
      element.decoding = 'async';

      const onAbort = (): void => {
        cleanupListeners();
        element.src = '';
        reject(new FallbackAbortedError());
      };

      const onLoad = (): void => {
        cleanupListeners();
        resolve(element);
      };

      const onError = (): void => {
        cleanupListeners();
        reject(new Error('HTMLImageElement failed to decode image'));
      };

      const cleanupListeners = (): void => {
        element.removeEventListener('load', onLoad);
        element.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
      };

      element.addEventListener('load', onLoad, { once: true });
      element.addEventListener('error', onError, { once: true });
      signal?.addEventListener('abort', onAbort, { once: true });
      element.src = objectUrl;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    const dimCheck = validateDimensions(width, height, limits);

    if (!dimCheck.ok) {
      revokeUrl();
      return {
        ok: false,
        reason: dimCheck.reason,
        message: `Decoded HTMLImageElement dimensions ${width}x${height} failed validation`,
      };
    }

    return {
      ok: true,
      source: img,
      width,
      height,
      cleanup: revokeUrl,
    };
  } catch (error) {
    revokeUrl();
    if (error instanceof FallbackAbortedError) {
      return {
        ok: false,
        reason: 'ABORTED',
        message: error.message,
      };
    }
    return {
      ok: false,
      reason: mapDecodeFailureReason(inspection),
      message:
        error instanceof Error ? error.message : 'HTMLImageElement decode failed',
    };
  }
}

async function decodeMainThreadSource(
  file: File,
  inspection: ImageInspection,
  limits: DimensionLimits,
  signal?: AbortSignal,
): Promise<DecodedMainSource> {
  if (typeof createImageBitmap === 'function') {
    const bitmapResult = await decodeImageBitmapStrict(
      file,
      inspection,
      limits,
    );

    if (bitmapResult.ok) {
      return {
        ok: true,
        source: bitmapResult.bitmap,
        width: bitmapResult.width,
        height: bitmapResult.height,
        cleanup: () => {
          try {
            bitmapResult.bitmap.close();
          } catch {
            // Ignore bitmap close errors.
          }
        },
      };
    }

    // Never bypass post-decode dimension rejections via HTMLImageElement.
    if (
      bitmapResult.reason === 'IMAGE_TOO_LARGE' ||
      bitmapResult.reason === 'INVALID_IMAGE'
    ) {
      return bitmapResult;
    }
  }

  return decodeWithHtmlImageElement(file, inspection, limits, signal);
}

async function canvasToBlobWithGuard(params: {
  readonly canvas: HTMLCanvasElement;
  readonly mimeType: 'image/webp' | 'image/jpeg';
  readonly quality: number;
  readonly timeoutMs: number;
  readonly clock: ClockPort;
  readonly signal?: AbortSignal;
}): Promise<CanvasToBlobOutcome> {
  const { canvas, mimeType, quality, timeoutMs, clock, signal } = params;

  if (signal?.aborted) {
    return { ok: false, reason: 'ABORTED' };
  }

  if (typeof canvas.toBlob !== 'function') {
    return { ok: false, reason: 'ENCODE_FAILED' };
  }

  const blobOutcome = await new Promise<
    | { readonly ok: true; readonly blob: Blob }
    | { readonly ok: false; readonly reason: 'ABORTED' | 'TIMEOUT' | 'NULL_BLOB' | 'ENCODE_FAILED' }
  >((resolve) => {
    let settled = false;

    const cleanup = (): void => {
      clock.clearTimeout(timerId);
      signal?.removeEventListener('abort', onAbort);
    };

    const finish = (
      outcome:
        | { readonly ok: true; readonly blob: Blob }
        | { readonly ok: false; readonly reason: 'ABORTED' | 'TIMEOUT' | 'NULL_BLOB' | 'ENCODE_FAILED' },
    ): void => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(outcome);
    };

    const onAbort = (): void => {
      finish({ ok: false, reason: 'ABORTED' });
    };

    const timerId = clock.setTimeout(() => {
      finish({ ok: false, reason: 'TIMEOUT' });
    }, Math.max(1, timeoutMs));

    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      canvas.toBlob(
        (blob) => {
          if (isNull(blob)) {
            finish({ ok: false, reason: 'NULL_BLOB' });
            return;
          }
          finish({ ok: true, blob });
        },
        mimeType,
        quality,
      );
    } catch {
      finish({ ok: false, reason: 'ENCODE_FAILED' });
    }
  });

  if (!blobOutcome.ok) {
    return blobOutcome;
  }

  if (signal?.aborted) {
    return { ok: false, reason: 'ABORTED' };
  }

  try {
    const buffer = await blobOutcome.blob.arrayBuffer();
    return { ok: true, bytes: new Uint8Array(buffer) };
  } catch {
    return { ok: false, reason: 'ENCODE_FAILED' };
  }
}

export function createMainThreadFallbackEncoder(
  clock: ClockPort,
): FallbackEncoderPort {
  return {
    async encode(req: FallbackEncodeRequest): Promise<FallbackEncodeResponse> {
      if (!isBrowserEnvironment()) {
        return {
          ok: false,
          reason: 'RUNTIME_UNSUPPORTED',
          message: 'Main-thread canvas fallback requires a browser DOM',
        };
      }

      if (req.signal?.aborted) {
        return { ok: false, reason: 'ABORTED' };
      }

      safeProgress(req.onProgress, 10);

      const decoded = await decodeMainThreadSource(
        req.file,
        req.inspection,
        req.strategy.limits,
        req.signal,
      );

      if (!decoded.ok) {
        return {
          ok: false,
          reason: decoded.reason,
          message: decoded.message,
        };
      }

      const originalWidth = decoded.width;
      const originalHeight = decoded.height;
      let destCanvas: HTMLCanvasElement | null = null;

      try {
        await yieldToMain(clock);
        if (req.signal?.aborted) {
          return { ok: false, reason: 'ABORTED' };
        }

        safeProgress(req.onProgress, 30);

        const rendered = await renderWithStepDown({
          source: decoded.source,
          sourceWidth: originalWidth,
          sourceHeight: originalHeight,
          strategy: req.strategy,
          createCanvas: (w, h) => {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            return canvas;
          },
          // Never set willReadFrequently on native toBlob canvases.
          willReadFrequentlyDestination: false,
          beforeStep: async () => {
            await yieldToMain(clock);
            if (req.signal?.aborted) {
              throw new FallbackAbortedError();
            }
          },
        });

        destCanvas = rendered.canvas;
        const outWidth = rendered.width;
        const outHeight = rendered.height;

        await yieldToMain(clock);
        if (req.signal?.aborted) {
          return { ok: false, reason: 'ABORTED' };
        }

        safeProgress(req.onProgress, 65);

        const targetMime = req.strategy.targetMimeType;
        const targetQuality =
          targetMime === 'image/jpeg'
            ? req.strategy.jpegQuality
            : req.strategy.quality;

        const firstEncode = await canvasToBlobWithGuard({
          canvas: destCanvas,
          mimeType: targetMime,
          quality: targetQuality,
          timeoutMs: req.timeoutMs,
          clock,
          signal: req.signal,
        });

        if (!firstEncode.ok) {
          if (firstEncode.reason === 'ABORTED') {
            return { ok: false, reason: 'ABORTED' };
          }
          if (firstEncode.reason === 'TIMEOUT') {
            return { ok: false, reason: 'TIMEOUT' };
          }

          if (
            targetMime === 'image/webp' &&
            req.strategy.allowJpegFallback &&
            !req.inspection.hasAlpha
          ) {
            await yieldToMain(clock);
            if (req.signal?.aborted) {
              return { ok: false, reason: 'ABORTED' };
            }

            const jpegRetry = await canvasToBlobWithGuard({
              canvas: destCanvas,
              mimeType: 'image/jpeg',
              quality: req.strategy.jpegQuality,
              timeoutMs: req.timeoutMs,
              clock,
              signal: req.signal,
            });

            if (
              jpegRetry.ok &&
              verifyEncodedMagicBytes(jpegRetry.bytes, 'image/jpeg')
            ) {
              safeProgress(req.onProgress, 100);
              return {
                ok: true,
                bytes: jpegRetry.bytes,
                mimeType: 'image/jpeg',
                width: outWidth,
                height: outHeight,
                originalWidth,
                originalHeight,
                executionPath: 'main-thread-jpeg',
              };
            }

            if (!jpegRetry.ok && jpegRetry.reason === 'ABORTED') {
              return { ok: false, reason: 'ABORTED' };
            }
            if (!jpegRetry.ok && jpegRetry.reason === 'TIMEOUT') {
              return { ok: false, reason: 'TIMEOUT' };
            }
          }

          return {
            ok: false,
            reason:
              targetMime === 'image/webp'
                ? 'SILENT_PNG_PREVENTED'
                : 'ENCODE_FAILED',
          };
        }

        if (verifyEncodedMagicBytes(firstEncode.bytes, targetMime)) {
          safeProgress(req.onProgress, 100);
          return {
            ok: true,
            bytes: firstEncode.bytes,
            mimeType: targetMime,
            width: outWidth,
            height: outHeight,
            originalWidth,
            originalHeight,
            executionPath:
              targetMime === 'image/jpeg'
                ? 'main-thread-jpeg'
                : 'main-thread-webp',
          };
        }

        // Enforce No-Silent-PNG Fallback Rule when WebP silently outputs PNG.
        if (
          targetMime === 'image/webp' &&
          req.strategy.allowJpegFallback &&
          !req.inspection.hasAlpha
        ) {
          await yieldToMain(clock);
          if (req.signal?.aborted) {
            return { ok: false, reason: 'ABORTED' };
          }

          const jpegRetry = await canvasToBlobWithGuard({
            canvas: destCanvas,
            mimeType: 'image/jpeg',
            quality: req.strategy.jpegQuality,
            timeoutMs: req.timeoutMs,
            clock,
            signal: req.signal,
          });

          if (
            jpegRetry.ok &&
            verifyEncodedMagicBytes(jpegRetry.bytes, 'image/jpeg')
          ) {
            safeProgress(req.onProgress, 100);
            return {
              ok: true,
              bytes: jpegRetry.bytes,
              mimeType: 'image/jpeg',
              width: outWidth,
              height: outHeight,
              originalWidth,
              originalHeight,
              executionPath: 'main-thread-jpeg',
            };
          }

          if (!jpegRetry.ok && jpegRetry.reason === 'ABORTED') {
            return { ok: false, reason: 'ABORTED' };
          }
          if (!jpegRetry.ok && jpegRetry.reason === 'TIMEOUT') {
            return { ok: false, reason: 'TIMEOUT' };
          }
        }

        return {
          ok: false,
          reason:
            targetMime === 'image/webp'
              ? 'SILENT_PNG_PREVENTED'
              : 'ENCODE_FAILED',
        };
      } catch (error) {
        if (error instanceof FallbackAbortedError || req.signal?.aborted) {
          return { ok: false, reason: 'ABORTED' };
        }
        return {
          ok: false,
          reason: 'ENCODE_FAILED',
          message:
            error instanceof Error
              ? error.message
              : 'Main-thread fallback encoding failed',
        };
      } finally {
        if (destCanvas) {
          releaseCanvasMemory(destCanvas);
        }
        decoded.cleanup();
      }
    },
  };
}
