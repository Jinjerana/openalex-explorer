import { HttpErrorResponse } from '@angular/common/http';

/** Seconds to wait when a 429 response gives no usable retry time. */
export const DEFAULT_RETRY_AFTER_SECONDS = 30;

export type ApiError =
  | { kind: 'rate-limit'; retryAfterSeconds: number }
  | { kind: 'other'; status: number };

/** Classifies an HTTP failure. Rate limits carry the time OpenAlex asks us to wait. */
export function toApiError(error: unknown, now = Date.now()): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'other', status: 0 };
  }
  if (error.status !== 429) {
    return { kind: 'other', status: error.status };
  }
  return { kind: 'rate-limit', retryAfterSeconds: readRetryAfter(error, now) };
}

function readRetryAfter(error: HttpErrorResponse, now: number): number {
  // OpenAlex puts the value in the JSON body; the Retry-After header is the HTTP standard.
  const fromBody = toSeconds((error.error as { retryAfter?: unknown } | null)?.retryAfter, now);
  return fromBody ?? toSeconds(error.headers?.get('Retry-After'), now) ?? DEFAULT_RETRY_AFTER_SECONDS;
}

/** Accepts seconds (number or numeric string) or an HTTP date. Returns whole seconds ≥ 1. */
function toSeconds(value: unknown, now: number): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.max(1, Math.ceil(value));
  }
  if (typeof value === 'string' && value.trim()) {
    const text = value.trim();
    if (/^\d+(\.\d+)?$/.test(text)) {
      return Math.max(1, Math.ceil(Number(text)));
    }
    const date = Date.parse(text);
    if (!Number.isNaN(date)) {
      return Math.max(1, Math.ceil((date - now) / 1000));
    }
  }
  return null;
}
