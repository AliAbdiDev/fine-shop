import { isPlainObject } from "@sindresorhus/is";

import {
  type ApiError,
  type ApiResult,
  type ApiSuccess,
} from "./types/client.types";

export interface ApiClientError extends Error, Omit<ApiError, "message"> {
  name: "ApiClientError";
  apiError: ApiError;
}

export function isApiClientError(error: unknown): error is ApiClientError {
  return (
    error instanceof Error &&
    error.name === "ApiClientError" &&
    "apiError" in error &&
    isPlainObject(error.apiError)
  );
}

export function createApiError(apiError: ApiError): ApiClientError {
  const err = new Error(
    apiError.message ?? `Request failed with status ${apiError.status}`,
  ) as ApiClientError;

  err.name = "ApiClientError";
  err.code = apiError.code;
  err.status = apiError.status;
  err.details = apiError.details;
  err.raw = apiError.raw;
  if (apiError.isCanceled) {
    err.isCanceled = true;
  }
  err.apiError = apiError;

  return err;
}

export function unwrap<T>(res: ApiResult<T>): ApiSuccess<T> {
  if (!res.ok) {
    throw createApiError(res.error);
  }
  return res;
}
