import { isNullOrUndefined, isPlainObject, isString } from "@sindresorhus/is";
import axios from "axios";

import {
  type BackendErrorCode,
  ERROR_MESSAGES,
} from "@/core/services/error-messages";

import {
  type ApiError,
  type ApiErrorDetails,
} from "../fetcher/types/client.types";
import {
  type ContractErrorDetails,
  type ErrorEnvelope,
} from "../fetcher/types/contract.types";

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return isPlainObject(value) && "error" in value && isPlainObject(value.error);
}

function isBackendCode(value: unknown): value is BackendErrorCode {
  return isString(value) && value in ERROR_MESSAGES;
}

function normalizeErrorDetails(
  details: ContractErrorDetails | undefined,
): ApiErrorDetails {
  if (!details) return null;

  if (Array.isArray(details)) {
    const list = details.map(String).filter(Boolean);
    return list.length > 0 ? { detail: list } : null;
  }

  if (!isPlainObject(details)) return null;

  const normalized: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(details)) {
    if (Array.isArray(value)) {
      const items = value.map(String).filter(Boolean);
      if (items.length > 0) normalized[key] = items;
    } else if (!isNullOrUndefined(value) && value !== "") {
      normalized[key] = [String(value)];
    }
  }

  return Object.keys(normalized).length > 0 ? normalized : null;
}

/** Normalize Axios, cancellation, and backend error envelopes into `ApiError`. */
export function normalizeApiError(error: unknown): ApiError {
  if (axios.isCancel(error)) {
    return {
      code: null,
      message: null,
      status: 0,
      details: null,
      raw: error,
      isCanceled: true,
    };
  }

  const axiosError = axios.isAxiosError(error) ? error : null;
  const status = axiosError?.response?.status ?? 0;
  const body = axiosError?.response?.data;
  const envelope = isErrorEnvelope(body) ? body.error : null;

  return {
    code: isBackendCode(envelope?.code) ? envelope.code : null,
    message: envelope?.message ?? null,
    status,
    details: normalizeErrorDetails(envelope?.details),
    raw: body ?? String(error),
  };
}

