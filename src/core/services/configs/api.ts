import axios, { type InternalAxiosRequestConfig } from "axios";

import { transformKeys } from "@/core/utils/helpers";

import { contractToClient } from "./fetcher/adapters";
import { createApi } from "./fetcher/fetcher";
import { isPlainData, readToken, shouldTransform } from "./fetcher/helper";

const baseURL = `${(process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "")}/api`;

export const axiosInstance = axios.create({
  baseURL,
  timeout: 90_000,
  paramsSerializer: {
    indexes: null,
  },
});

axiosInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = readToken(config);
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }

  if (shouldTransform(config)) {
    if (
      isPlainData(config.data) ||
      config.data instanceof FormData ||
      config.data instanceof URLSearchParams
    ) {
      config.data = transformKeys(config.data, "snake");
    }

    if (isPlainData(config.params)) {
      config.params = transformKeys(config.params, "snake");
    }
  }

  // Let the runtime generate the multipart boundary when sending FormData.
  if (config.data instanceof FormData) {
    config.headers.delete("Content-Type");
  }

  return config;
});

axiosInstance.interceptors.response.use(
  (response) => {
    if (
      response.status >= 200 &&
      response.status < 300 &&
      shouldTransform(response.config) &&
      isPlainData(response.data)
    ) {
      response.data = transformKeys(response.data, "camel");
    }

    if (process.env.NODE_ENV === "development") {
      console.warn("[api:success]", {
        method: response.config.method?.toUpperCase(),
        url: response.config.url,
        status: response.status,
        data: response.data,
      });
    }

    return response;
  },
  (error) => {
    if (process.env.NODE_ENV === "development" && !axios.isCancel(error)) {
      const axiosError = axios.isAxiosError(error) ? error : null;
      console.error("[api:error]", {
        method: axiosError?.config?.method?.toUpperCase(),
        url: axiosError?.config?.url,
        status: axiosError?.response?.status ?? 0,
        data: axiosError?.response?.data ?? error,
      });
    }

    return Promise.reject(error);
  },
);

export const api = createApi({
  client: axiosInstance,
  defaultAdapter: contractToClient,
});