import { isAxiosError, isCancel } from "axios";

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1 || isCancel(error)) return false;
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return !status || status >= 500 || status === 408 || status === 429;
}
