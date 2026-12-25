import { type AppErrorCode } from "@/core/services/error-messages";

export interface ApiSuccess<T> {
  ok: true;
  status: number;
  statusText: string;
  data: T;
}

export type ApiErrorDetails = Record<string, string[]> | null;

export interface ApiError {
  code: AppErrorCode | null;
  status: number;
  message: string | null;
  details: ApiErrorDetails;
  raw: unknown;
  isCanceled?: boolean;
}

export interface ApiFailure {
  ok: false;
  status: number;
  statusText: string;
  error: ApiError;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;
