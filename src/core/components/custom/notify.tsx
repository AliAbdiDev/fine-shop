import { isNullOrUndefined, isPlainObject, isString } from "@sindresorhus/is";
import { toast } from "sonner";

import { APP_MODE } from "@/core/constants/misc";
import {
  ERROR_MESSAGES,
  type ErrorMessagesKeys,
  GENERIC_ERROR,
  GENERIC_SUCCESS,
} from "@/core/constants/status-messages";
import { type ApiError } from "@/core/services/configs/fetcher/types/client.types";

type ApiErrorLike = Partial<ApiError> & { apiError?: ApiError };

function extractApiError(e: unknown): Partial<ApiError> | null {
  if (e instanceof Error && e.name === "ApiClientError") {
    const clientErr = e as Error & ApiErrorLike;
    return clientErr.apiError ?? clientErr;
  }

  if (isPlainObject(e) && "code" in e && "status" in e) {
    return e as Partial<ApiError>;
  }

  return null;
}

export function resolveErrorMessage(error: unknown): string {
  if (isString(error)) {
    const trimmed = error.trim();
    if (!trimmed) return GENERIC_ERROR;
    if (trimmed in ERROR_MESSAGES) {
      return ERROR_MESSAGES[trimmed as ErrorMessagesKeys];
    }
    return error;
  }

  const apiError = extractApiError(error);
  if (apiError) {
    const { code, status } = apiError;
    if (code && code in ERROR_MESSAGES) {
      return ERROR_MESSAGES[code as ErrorMessagesKeys];
    }
    if (status === 0) return ERROR_MESSAGES.NETWORK_ERROR;
    if (typeof status === "number" && status >= 500) {
      return ERROR_MESSAGES.SERVER_ERROR;
    }
    return GENERIC_ERROR;
  }

  return GENERIC_ERROR;
}

export const notify = {
  success: (title: string = GENERIC_SUCCESS, description?: string) => {
    if (!APP_MODE.isClient()) return;
    toast.success(title, { description });
  },

  error: (error?: unknown) => {
    if (!APP_MODE.isClient()) return;

    const apiError = extractApiError(error);
    if (apiError?.isCanceled) return;

    const msg = resolveErrorMessage(error);
    if (!isNullOrUndefined(msg)) {
      toast.error(msg);
      return;
    }

    if (typeof error === "string") {
      toast.error(error);
      return;
    }
  },

  info: (title: string, description?: string) => {
    if (!APP_MODE.isClient()) return;
    toast.info(title, { description });
  },

  warning: (title: string, description?: string) => {
    if (!APP_MODE.isClient()) return;
    toast.warning(title, { description });
  },
};
