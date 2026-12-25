import { AxiosError, AxiosHeaders, CanceledError } from "axios";
import { describe, expect, it } from "vitest";

import { normalizeApiError } from "./normalizeError";

function makeAxiosError(status: number, data: unknown) {
  const headers = new AxiosHeaders();
  return new AxiosError("Request failed", "ERR_BAD_RESPONSE", undefined, undefined, {
    status,
    statusText: "Error",
    headers,
    config: { headers },
    data,
  });
}

describe("normalizeApiError", () => {
  it("normalizes canceled requests with isCanceled flag", () => {
    const cancelError = new CanceledError("aborted");

    expect(normalizeApiError(cancelError)).toEqual({
      code: null,
      message: null,
      status: 0,
      details: null,
      raw: cancelError,
      isCanceled: true,
    });
  });

  it("extracts backend error envelope and normalizes string, array, and object details", () => {
    const err = makeAxiosError(422, {
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: {
          email: "Already exists",
          password: ["Too short", ""],
          empty: "",
        },
      },
    });

    expect(normalizeApiError(err)).toEqual({
      code: "VALIDATION_ERROR",
      message: "Invalid input",
      status: 422,
      details: {
        email: ["Already exists"],
        password: ["Too short"],
      },
      raw: err.response?.data,
    });
  });

  it("wraps top-level array error details under detail key", () => {
    const err = makeAxiosError(400, {
      error: {
        code: "INVALID_REQUEST",
        message: null,
        details: ["Bad payload", ""],
      },
    });

    expect(normalizeApiError(err)).toEqual({
      code: "INVALID_REQUEST",
      message: null,
      status: 400,
      details: {
        detail: ["Bad payload"],
      },
      raw: err.response?.data,
    });
  });

  it("returns null code and details for non-JSON 500 responses", () => {
    const html = "<html><body>502 Bad Gateway</body></html>";
    const err = makeAxiosError(502, html);

    expect(normalizeApiError(err)).toEqual({
      code: null,
      message: null,
      status: 502,
      details: null,
      raw: html,
    });
  });

  it("returns status 0 and raw string for network errors without response", () => {
    const err = new AxiosError("Network Error", "ERR_NETWORK");

    expect(normalizeApiError(err)).toEqual({
      code: null,
      message: null,
      status: 0,
      details: null,
      raw: String(err),
    });
  });

  it("drops unknown backend error codes", () => {
    const err = makeAxiosError(400, {
      error: {
        code: "UNREGISTERED_CODE",
        message: "Unknown",
        details: null,
      },
    });

    expect(normalizeApiError(err).code).toBeNull();
  });
});

