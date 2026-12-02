import axios, { AxiosHeaders, type AxiosInstance } from "axios";

import {
  type BackendErrorCode,
  ERROR_MESSAGES,
} from "@/core/constants/status-messages";

import {
  type AdapterOutput,
  type DefaultAdapter,
  type ResponseAdapter,
  contractToClient,
} from "./adapters";
import {
  type DeleteRequestOptions,
  type FetcherOptions,
  type RequestBody,
  type RequestOptions,
} from "./fetcher.types";
import { isPlainData } from "./helper";
import {
  type ApiError,
  type ApiFailure,
  type ApiResult,
  type ApiSuccess,
} from "./types/client.types";
import { type ErrorEnvelope } from "./types/contract.types";

const isErrorEnvelope = (v: unknown): v is ErrorEnvelope =>
  isPlainData(v) &&
  !Array.isArray(v) &&
  "error" in v &&
  isPlainData(v.error);

const isBackendCode = (v: unknown): v is BackendErrorCode =>
  typeof v === "string" && v in ERROR_MESSAGES;

function toError(status: number, body: unknown, raw: unknown): ApiError {
  const envelope = isErrorEnvelope(body) ? body.error : null;

  return {
    code: isBackendCode(envelope?.code) ? envelope.code : null,
    message: envelope?.message ?? null,
    status,
    details: envelope?.details ?? null,
    raw: body ?? String(raw),
  };
}

export interface AdapterOptions<TContract, TClient> {
  adapter?: ResponseAdapter<TContract, TClient>;
}

export interface AuthOptions {
  token?: string | null;
}

export function createApi({
  client,
  defaultAdapter = contractToClient,
}: {
  client: AxiosInstance;
  defaultAdapter?: DefaultAdapter;
}) {
  /**
   * @typeParam TContract - Shape of the raw response coming from the backend.
   * @typeParam TClient   - Shape the frontend consumes after the adapter runs.
   * @typeParam TBody     - Shape of the request body.
   */
  async function request<
    TContract,
    TClient = TContract,
    TBody extends RequestBody = RequestBody,
  >(
    url: string,
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    options: FetcherOptions<TBody> &
      AdapterOptions<TContract, TClient> &
      AuthOptions = {},
  ): Promise<ApiResult<TClient>> {
    const { adapter, token, data, ...axiosConfig } = options;

    if (token) {
      if (axiosConfig.headers instanceof AxiosHeaders) {
        const headers = AxiosHeaders.from(axiosConfig.headers);
        headers.set("Authorization", `Bearer ${token}`);
        axiosConfig.headers = headers;
      } else {
        axiosConfig.headers = {
          ...axiosConfig.headers,
          Authorization: `Bearer ${token}`,
        };
      }
    }

    try {
      const response = await client.request<TContract>({
        ...axiosConfig,
        url,
        method,
        ...(data !== undefined ? { data } : {}),
      });

      const rawData = (
        response.status === 204 ? null : (response.data ?? null)
      ) as TContract;

      const adapted: AdapterOutput<TClient> = adapter
        ? adapter(rawData)
        : (defaultAdapter(rawData, axiosConfig.params) as AdapterOutput<TClient>);

      const res: ApiSuccess<TClient> = {
        ok: true,
        status: response.status,
        statusText: response.statusText,
        data: adapted.data,
        ...(adapted.meta ? { meta: adapted.meta } : {}),
      };

      if (process.env.NODE_ENV === "development") {
        console.warn("[api:success]", res);
      }

      return res;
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

      const res: ApiFailure = {
        ok: false,
        status,
        statusText,
        error: toError(status, axiosError?.response?.data, error),
      };

      if (process.env.NODE_ENV === "development") {
        console.error("[api:error]", { ...res, raw: res.error.raw });
      }

      return res;
    }
  }

  type GetOptions<TContract, TClient> = RequestOptions &
    AdapterOptions<TContract, TClient> &
    AuthOptions;

  type BodyOptions<
    TContract,
    TClient,
    TBody extends RequestBody,
  > = Omit<FetcherOptions<TBody>, "data"> &
    AdapterOptions<TContract, TClient> &
    AuthOptions;

  type DeleteOptions<
    TContract,
    TClient,
    TBody extends RequestBody,
  > = DeleteRequestOptions<TBody> &
    AdapterOptions<TContract, TClient> &
    AuthOptions;

  return {
    get: <TContract, TClient = TContract>(
      url: string,
      options?: GetOptions<TContract, TClient>,
    ) => request<TContract, TClient>(url, "GET", options),

    post: <
      TContract,
      TClient = TContract,
      TBody extends RequestBody = RequestBody,
    >(
      url: string,
      data?: TBody,
      options?: BodyOptions<TContract, TClient, TBody>,
    ) => request<TContract, TClient, TBody>(url, "POST", { ...options, data }),

    put: <
      TContract,
      TClient = TContract,
      TBody extends RequestBody = RequestBody,
    >(
      url: string,
      data?: TBody,
      options?: BodyOptions<TContract, TClient, TBody>,
    ) => request<TContract, TClient, TBody>(url, "PUT", { ...options, data }),

    patch: <
      TContract,
      TClient = TContract,
      TBody extends RequestBody = RequestBody,
    >(
      url: string,
      data?: TBody,
      options?: BodyOptions<TContract, TClient, TBody>,
    ) => request<TContract, TClient, TBody>(url, "PATCH", { ...options, data }),

    delete: <
      TContract,
      TClient = TContract,
      TBody extends RequestBody = RequestBody,
    >(
      url: string,
      options?: DeleteOptions<TContract, TClient, TBody>,
    ) => request<TContract, TClient, TBody>(url, "DELETE", options),
  };
}