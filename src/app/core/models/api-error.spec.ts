import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { DEFAULT_RETRY_AFTER_SECONDS, toApiError } from './api-error';

const http429 = (error: unknown, headers: Record<string, string> = {}) =>
  new HttpErrorResponse({ status: 429, error, headers: new HttpHeaders(headers) });

describe('toApiError', () => {
  it('reads retryAfter from the OpenAlex JSON body', () => {
    expect(toApiError(http429({ error: 'Rate limit exceeded', retryAfter: 40 }))).toEqual({
      kind: 'rate-limit',
      retryAfterSeconds: 40,
    });
  });

  it('reads the Retry-After header in seconds', () => {
    expect(toApiError(http429(null, { 'Retry-After': '12' }))).toEqual({ kind: 'rate-limit', retryAfterSeconds: 12 });
  });

  it('reads the Retry-After header as an HTTP date', () => {
    const now = Date.parse('2026-12-14T10:00:00Z');
    const error = http429(null, { 'Retry-After': 'Mon, 14 Dec 2026 10:00:25 GMT' });
    expect(toApiError(error, now)).toEqual({ kind: 'rate-limit', retryAfterSeconds: 25 });
  });

  it('prefers the body over the header and rounds up', () => {
    expect(toApiError(http429({ retryAfter: 2.2 }, { 'Retry-After': '99' }))).toEqual({
      kind: 'rate-limit',
      retryAfterSeconds: 3,
    });
  });

  it('uses the default when no retry time is given', () => {
    expect(toApiError(http429('Too many requests'))).toEqual({
      kind: 'rate-limit',
      retryAfterSeconds: DEFAULT_RETRY_AFTER_SECONDS,
    });
  });

  it('classifies other failures by status', () => {
    expect(toApiError(new HttpErrorResponse({ status: 500 }))).toEqual({ kind: 'other', status: 500 });
    expect(toApiError(new HttpErrorResponse({ status: 0 }))).toEqual({ kind: 'other', status: 0 });
    expect(toApiError(new Error('boom'))).toEqual({ kind: 'other', status: 0 });
  });
});
