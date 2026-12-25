import axios, { type AxiosInstance } from "axios";

import {
  type DeleteRequestOptions,
  type FetcherOptions,
  type RequestBody,
  type RequestOptions,
} from "./fetcher.types";
import {
  type ApiFailure,
  type ApiResult,
  type ApiSuccess,
} from "./types/client.types";
import { isApiClientError } from "./unwrap";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export function createApi({ client }: { client: AxiosInstance }) {
  /** @typeParam TResponse - Response data type returned in `ApiSuccess<TResponse>`. */
  async function request<TResponse = unknown>(
    url: string,
    method: HttpMethod,
    options: FetcherOptions = {},
  ): Promise<ApiResult<TResponse>> {
    const { data, ...axiosConfig } = options;

    try {
      const response = await client.request({
        ...axiosConfig,
        url,
        method,
        ...(data !== undefined ? { data } : {}),
      });

      const rawData: unknown =
        response.status === 204 ? null : (response.data ?? null);

      return {
        ok: true,
        status: response.status,
        statusText: response.statusText,
        data: rawData as TResponse,
      } satisfies ApiSuccess<TResponse>;
    } catch (error) {
      if (isApiClientError(error)) {
        return {
          ok: false,
          status: error.apiError.status,
          statusText: "",
          error: error.apiError,
        } satisfies ApiFailure;
      }

      if (axios.isCancel(error)) {
        return {
          ok: false,
          status: 0,
          statusText: "",
          error: {
            code: null,
            message: null,
            status: 0,
            details: null,
            raw: error,
            isCanceled: true,
          },
        } satisfies ApiFailure;
      }

      const axiosError = axios.isAxiosError(error) ? error : null;
      const status = axiosError?.response?.status ?? 0;
      const statusText = axiosError?.response?.statusText ?? "";

      return {
        ok: false,
        status,
        statusText,
        error: {
          code: null,
          message: null,
          status,
          details: null,
          raw: axiosError?.response?.data ?? error,
        },
      } satisfies ApiFailure;
    }
  }

  const withBody =
    (method: "POST" | "PUT" | "PATCH") =>
      <TResponse = unknown>(
        url: string,
        data?: RequestBody,
        options?: RequestOptions,
      ) =>
        request<TResponse>(url, method, { ...options, data });

  return {
    get: <TResponse = unknown>(url: string, options?: RequestOptions) =>
      request<TResponse>(url, "GET", options),

    post: withBody("POST"),
    put: withBody("PUT"),
    patch: withBody("PATCH"),

    delete: <TResponse = unknown>(
      url: string,
      options?: DeleteRequestOptions,
    ) => request<TResponse>(url, "DELETE", options),
  };
}