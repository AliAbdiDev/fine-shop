import axios, { type AxiosInstance } from "axios";

import {
  type AdapterOutput,
  type DefaultAdapter,
  contractToClient,
  errorToClient,
} from "./adapters";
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

export interface AdapterOptions<TResponse> {
  /** Optional adapter converting the raw backend payload to the client response shape. */
  adapter?(raw: unknown): AdapterOutput<TResponse>;
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export function createApi({
  client,
  defaultAdapter = contractToClient,
}: {
  client: AxiosInstance;
  defaultAdapter?: DefaultAdapter;
}) {
  /** @typeParam TResponse - Client-facing response data type returned in `ApiSuccess<TResponse>`. */
  async function request<TResponse = unknown>(
    url: string,
    method: HttpMethod,
    options: FetcherOptions & AdapterOptions<TResponse> = {},
  ): Promise<ApiResult<TResponse>> {
    const { adapter, data, ...axiosConfig } = options;

    try {
      const response = await client.request({
        ...axiosConfig,
        url,
        method,
        ...(data !== undefined ? { data } : {}),
      });

      const rawData: unknown =
        response.status === 204 ? null : (response.data ?? null);

      const adapted: AdapterOutput<TResponse> = adapter
        ? adapter(rawData)
        : (defaultAdapter(rawData, axiosConfig.params) as AdapterOutput<TResponse>);

      return {
        ok: true,
        status: response.status,
        statusText: response.statusText,
        data: adapted.data,
        ...(adapted.meta ? { meta: adapted.meta } : {}),
      } satisfies ApiSuccess<TResponse>;
    } catch (error) {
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
        };
      }

      const axiosError = axios.isAxiosError(error) ? error : null;
      const status = axiosError?.response?.status ?? 0;
      const statusText = axiosError?.response?.statusText ?? "";

      return {
        ok: false,
        status,
        statusText,
        error: errorToClient(status, axiosError?.response?.data, error),
      } satisfies ApiFailure;
    }
  }

  const withBody =
    (method: "POST" | "PUT" | "PATCH") =>
    <TResponse = unknown>(
      url: string,
      data?: RequestBody,
      options?: RequestOptions & AdapterOptions<TResponse>,
    ) =>
      request<TResponse>(url, method, { ...options, data });

  return {
    get: <TResponse = unknown>(
      url: string,
      options?: RequestOptions & AdapterOptions<TResponse>,
    ) => request<TResponse>(url, "GET", options),

    post: withBody("POST"),
    put: withBody("PUT"),
    patch: withBody("PATCH"),

    delete: <TResponse = unknown>(
      url: string,
      options?: DeleteRequestOptions & AdapterOptions<TResponse>,
    ) => request<TResponse>(url, "DELETE", options),
  };
}