import { Inject, Injectable } from '@nestjs/common';

export type RequestLog = {
  event: 'http_request' | 'http_error' | 'database_error';
  requestId?: string;
  method?: string;
  status?: number;
  durationMs?: number;
};
export const REQUEST_LOG_SINK = Symbol('REQUEST_LOG_SINK');
export type RequestLogSink = (entry: RequestLog) => void;

@Injectable()
export class RequestLogger {
  constructor(@Inject(REQUEST_LOG_SINK) private readonly sink: RequestLogSink) {}

  write(entry: RequestLog): void {
    // The sink receives an explicit allowlist, never request/error objects or URLs.
    try {
      this.sink({
        event: entry.event,
        requestId: entry.requestId,
        method: entry.method,
        status: entry.status,
        durationMs: entry.durationMs,
      });
    } catch {
      /* A failed log sink must not expose data or break requests. */
    }
  }
}
