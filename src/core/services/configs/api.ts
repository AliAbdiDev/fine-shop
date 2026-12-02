import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from "axios";

import { transformKeys } from "@/core/utils/helpers";

import { contractToClient } from "./fetcher/adapters";
import { createApi } from "./fetcher/fetcher";
import { isPlainData, shouldTransform } from "./fetcher/helper";

const baseURL = `${(process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "")}/api`;

export const axiosInstance = axios.create({
  baseURL,
  timeout: 90_000,
  paramsSerializer: {
    indexes: null,
  },
});

axiosInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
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
  if (config.data instanceof FormData && config.headers) {
    const headers = AxiosHeaders.from(config.headers);
    headers.delete("Content-Type");
    config.headers = headers;
  }

  return config;
});

axiosInstance.interceptors.response.use((response) => {
  if (
    response.status >= 200 &&
    response.status < 300 &&
    shouldTransform(response.config) &&
    isPlainData(response.data)
  ) {
    response.data = transformKeys(response.data, "camel");
  }

  return response;
});

export const api = createApi({
  client: axiosInstance,
  defaultAdapter: contractToClient,
});