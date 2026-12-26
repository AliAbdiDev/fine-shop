import { isFunction } from '@sindresorhus/is';

import type { FileSliceReaderPort } from '../core/ports';

export class FileUnreadableError extends Error {
  readonly code = 'FILE_UNREADABLE' as const;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'NotReadableError';
  }
}

function readBlobWithFileReader(blob: Blob): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    if (typeof FileReader !== 'function') {
      reject(new FileUnreadableError('FileReader is not available'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new FileUnreadableError('Unexpected FileReader result type'));
      }
    };
    reader.onerror = () => {
      reject(
        new FileUnreadableError('Failed to read file slice via FileReader', {
          cause: reader.error,
        }),
      );
    };
    reader.onabort = () => {
      reject(new FileUnreadableError('FileReader slice read aborted'));
    };
    reader.readAsArrayBuffer(blob);
  });
}

const SLICE_READ_TIMEOUT_MS = 5_000;

function withReadTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timerId = globalThis.setTimeout(() => {
      reject(new FileUnreadableError(`File slice read timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        globalThis.clearTimeout(timerId);
        resolve(value);
      },
      (error) => {
        globalThis.clearTimeout(timerId);
        reject(error);
      },
    );
  });
}

export const browserFileSliceReader: FileSliceReaderPort = {
  async readSlice(file: File, start: number, end: number): Promise<Uint8Array> {
    if (!file || typeof file.slice !== 'function') {
      throw new FileUnreadableError('Invalid file input');
    }

    const safeStart = Math.max(0, Math.min(Math.floor(start), file.size));
    const safeEnd = Math.max(safeStart, Math.min(Math.floor(end), file.size));

    if (safeEnd <= safeStart) {
      return new Uint8Array(0);
    }

    const slice = file.slice(safeStart, safeEnd);

    try {
      const readPromise = isFunction(slice.arrayBuffer)
        ? slice.arrayBuffer()
        : readBlobWithFileReader(slice);
      const buffer = await withReadTimeout(readPromise, SLICE_READ_TIMEOUT_MS);
      return new Uint8Array(buffer);
    } catch (error) {
      if (error instanceof FileUnreadableError) {
        throw error;
      }
      throw new FileUnreadableError(
        error instanceof Error ? error.message : 'Unable to read file slice',
        { cause: error },
      );
    }
  },
};
