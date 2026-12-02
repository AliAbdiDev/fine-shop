import { type AxiosRequestConfig } from "axios";

export interface TransformOptions {
  skipTransform?: boolean;
}

/**
 * Allowed request payload types for the HTTP wrapper.
 * Supports plain DTO objects/interfaces, arrays, FormData, URLSearchParams, and binary bodies.
 */
export type RequestBody =
  | Record<string, unknown>
  | unknown[]
  | object
  | string
  | FormData
  | URLSearchParams
  | Blob
  | ArrayBuffer
  | ArrayBufferView
  | null;

/**
 * Request configuration options extending AxiosRequestConfig without positional method/url/adapter fields.
 */
export type FetcherOptions<TBody extends RequestBody = RequestBody> = Omit<
  AxiosRequestConfig,
  "url" | "method" | "data" | "adapter"
> &
  TransformOptions & {
    data?: TBody;
  };

/** Request options for bodyless methods such as GET. */
export type RequestOptions = Omit<FetcherOptions, "data">;

/** Request options for DELETE requests, allowing an optional body via `data`. */
export type DeleteRequestOptions<TBody extends RequestBody = RequestBody> =
  FetcherOptions<TBody>;