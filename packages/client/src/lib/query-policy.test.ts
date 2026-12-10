import { describe, expect, it } from "vitest";
import { AxiosError, CanceledError, type AxiosResponse } from "axios";
import { shouldRetryQuery } from "./query-policy";

describe("query retry policy", () => {
  it.each([400, 401, 403, 404, 422])("does not retry HTTP %s", (status) => {
    const error = new AxiosError("request failed", undefined, undefined, undefined, { status } as AxiosResponse);
    expect(shouldRetryQuery(0, error)).toBe(false);
  });

  it.each([408, 429, 500, 503, undefined])("retries transient failure %s once", (status) => {
    const error = new AxiosError("request failed", undefined, undefined, undefined, status ? { status } as AxiosResponse : undefined);
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });

  it("does not retry canceled requests or programming errors", () => {
    expect(shouldRetryQuery(0, new CanceledError())).toBe(false);
    expect(shouldRetryQuery(0, new TypeError("invalid response"))).toBe(false);
  });
});
