import {
  decodeImageBitmapStrict,
  releaseCanvasMemory,
  renderWithStepDown,
} from './canvas-ops';
import {
  encodeImageDataToWebp,
  ensureWebpWasmModule,
} from './wasm-loader';
import { verifyEncodedMagicBytes } from '../core/sanitize';

import type { WorkerEncodeResponse } from '../core/ports';
import type { ImageInspection, OptimizationStrategy } from '../types';
import type { ResolvedWasmPayload } from './wasm-loader';

export interface WorkerInboundMessage {
  readonly type: 'encode';
  readonly epoch: number;
  readonly jobId: number;
  readonly file: File;
  readonly strategy: OptimizationStrategy;
  readonly inspection: ImageInspection;
  readonly resolvedWasm: ResolvedWasmPayload;
}

export type WorkerOutboundMessage =
  | {
      readonly type: 'progress';
      readonly epoch: number;
      readonly jobId: number;
      readonly percent: number;
    }
  | {
      readonly type: 'result';
      readonly epoch: number;
      readonly jobId: number;
      readonly response: WorkerEncodeResponse;
    }
  | {
      readonly type: 'fatal-error';
      readonly epoch: number;
      readonly jobId: number;
      readonly message: string;
    };

interface DedicatedWorkerScopeLike {
  postMessage(message: WorkerOutboundMessage, transfer?: Transferable[]): void;
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<WorkerInboundMessage>) => void,
  ): void;
  addEventListener(
    type: 'error',
    listener: (event: ErrorEvent) => void,
  ): void;
  addEventListener(
    type: 'unhandledrejection',
    listener: (event: PromiseRejectionEvent) => void,
  ): void;
}

const workerScope = self as unknown as DedicatedWorkerScopeLike;

let activeJobMeta: { readonly epoch: number; readonly jobId: number } | null =
  null;

function postProgress(epoch: number, jobId: number, percent: number): void {
  workerScope.postMessage({
    type: 'progress',
    epoch,
    jobId,
    percent,
  });
}

function postResult(
  epoch: number,
  jobId: number,
  response: WorkerEncodeResponse,
): void {
  if (response.ok) {
    workerScope.postMessage(
      {
        type: 'result',
        epoch,
        jobId,
        response,
      },
      [response.bytes.buffer],
    );
    return;
  }

  workerScope.postMessage({
    type: 'result',
    epoch,
    jobId,
    response,
  });
}

workerScope.addEventListener('error', (event) => {
  if (!activeJobMeta) {
    return;
  }
  const { epoch, jobId } = activeJobMeta;
  workerScope.postMessage({
    type: 'fatal-error',
    epoch,
    jobId,
    message: event.message || 'Unhandled error inside optimizer worker',
  });
});

workerScope.addEventListener('unhandledrejection', (event) => {
  if (!activeJobMeta) {
    return;
  }
  const { epoch, jobId } = activeJobMeta;
  const reason = event.reason;
  const message =
    reason instanceof Error
      ? reason.message
      : String(reason ?? 'Unhandled promise rejection inside optimizer worker');
  workerScope.postMessage({
    type: 'fatal-error',
    epoch,
    jobId,
    message,
  });
});

async function handleEncodeJob(msg: WorkerInboundMessage): Promise<void> {
  const { epoch, jobId, file, strategy, inspection, resolvedWasm } = msg;
  activeJobMeta = { epoch, jobId };

  try {
    postProgress(epoch, jobId, 10);

    const decoded = await decodeImageBitmapStrict(
      file,
      inspection,
      strategy.limits,
    );
    if (!decoded.ok) {
      postResult(epoch, jobId, {
        ok: false,
        reason: decoded.reason,
        message: decoded.message,
      });
      return;
    }

    const { bitmap, width: originalWidth, height: originalHeight } = decoded;

    try {
      postProgress(epoch, jobId, 30);

      if (typeof OffscreenCanvas !== 'function') {
        postResult(epoch, jobId, {
          ok: false,
          reason: 'RUNTIME_UNSUPPORTED',
          message: 'OffscreenCanvas is unavailable inside worker',
        });
        return;
      }

      // Path A: Native OffscreenCanvas WebP/JPEG (GPU-accelerated, no willReadFrequently).
      if (!strategy.preferWasm) {
        let nativeCanvasOutput: {
          readonly bytes: Uint8Array;
          readonly width: number;
          readonly height: number;
        } | null = null;

        try {
          const rendered = await renderWithStepDown({
            source: bitmap,
            sourceWidth: originalWidth,
            sourceHeight: originalHeight,
            strategy,
            createCanvas: (w, h) => new OffscreenCanvas(w, h),
            willReadFrequentlyDestination: false,
          });

          try {
            const quality =
              strategy.targetMimeType === 'image/jpeg'
                ? strategy.jpegQuality
                : strategy.quality;
            const blob = await rendered.canvas.convertToBlob({
              type: strategy.targetMimeType,
              quality,
            });
            const bytes = new Uint8Array(await blob.arrayBuffer());
            nativeCanvasOutput = {
              bytes,
              width: rendered.width,
              height: rendered.height,
            };
          } finally {
            releaseCanvasMemory(rendered.canvas);
          }
        } catch {
          nativeCanvasOutput = null;
        }

        if (
          nativeCanvasOutput &&
          verifyEncodedMagicBytes(
            nativeCanvasOutput.bytes,
            strategy.targetMimeType,
          )
        ) {
          postProgress(epoch, jobId, 100);
          postResult(epoch, jobId, {
            ok: true,
            bytes: nativeCanvasOutput.bytes,
            mimeType: strategy.targetMimeType,
            width: nativeCanvasOutput.width,
            height: nativeCanvasOutput.height,
            originalWidth,
            originalHeight,
            executionPath: 'worker-canvas',
          });
          return;
        }

        if (strategy.targetMimeType === 'image/jpeg') {
          postResult(epoch, jobId, {
            ok: false,
            reason: 'ENCODE_FAILED',
            message: 'Native OffscreenCanvas JPEG encoding failed',
          });
          return;
        }
      }

      // Path B: WASM WebP encoder (willReadFrequently strictly on final canvas only).
      const wasmInit = await ensureWebpWasmModule(resolvedWasm);
      if (!wasmInit.ok) {
        postResult(epoch, jobId, {
          ok: false,
          reason: wasmInit.reason,
          isFatalCapability: wasmInit.isFatalCapability,
          message: wasmInit.message,
        });
        return;
      }

      postProgress(epoch, jobId, 50);

      const rendered = await renderWithStepDown({
        source: bitmap,
        sourceWidth: originalWidth,
        sourceHeight: originalHeight,
        strategy,
        createCanvas: (w, h) => new OffscreenCanvas(w, h),
        willReadFrequentlyDestination: true,
      });

      let imageData: ImageData;
      const outWidth = rendered.width;
      const outHeight = rendered.height;

      try {
        imageData = rendered.ctx.getImageData(0, 0, outWidth, outHeight);
      } finally {
        // Release canvas backing buffer before WASM allocation peaks.
        releaseCanvasMemory(rendered.canvas);
      }

      postProgress(epoch, jobId, 75);

      const encodedBytes = await encodeImageDataToWebp(
        imageData,
        strategy.webpEncodeOptions,
      );

      if (!verifyEncodedMagicBytes(encodedBytes, 'image/webp')) {
        postResult(epoch, jobId, {
          ok: false,
          reason: 'SILENT_PNG_PREVENTED',
          message: 'WASM encoder returned invalid WebP header bytes',
        });
        return;
      }

      postProgress(epoch, jobId, 100);
      postResult(epoch, jobId, {
        ok: true,
        bytes: encodedBytes,
        mimeType: 'image/webp',
        width: outWidth,
        height: outHeight,
        originalWidth,
        originalHeight,
        executionPath: 'worker-wasm',
      });
    } finally {
      bitmap.close();
    }
  } catch (error) {
    postResult(epoch, jobId, {
      ok: false,
      reason: 'ENCODE_FAILED',
      message:
        error instanceof Error ? error.message : 'Worker encode failed',
    });
  } finally {
    activeJobMeta = null;
  }
}

workerScope.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'encode') {
    return;
  }
  void handleEncodeJob(data);
});
