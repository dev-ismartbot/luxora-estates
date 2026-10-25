import { randomUUID } from 'node:crypto';
import {
  Catch,
  HttpException,
  Inject,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { ApiErrorResponse } from '@luxora/contracts';
import { ApiException, errorForStatus } from './api-exception.js';
import type { ApiRequest } from './request.js';
import { RequestLogger } from './request-logger.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(
    @Inject(HttpAdapterHost) private readonly adapter: HttpAdapterHost,
    @Inject(RequestLogger) private readonly logger: RequestLogger,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<ApiRequest>();
    const response = context.getResponse();
    const error = this.normalize(exception);
    const status = error.getStatus();
    const requestId = request.requestId ?? randomUUID();
    const body: ApiErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.fields ? { fields: error.fields } : {}),
      },
      requestId,
    };
    if (status >= 500) this.logger.write({ event: 'http_error', requestId, status });
    if (!this.adapter.httpAdapter.isHeadersSent(response)) {
      this.adapter.httpAdapter.setHeader(response, 'X-Request-Id', requestId);
      this.adapter.httpAdapter.reply(response, body, status);
    }
  }

  private normalize(error: unknown): ApiException {
    if (error instanceof ApiException) return error;
    if (error instanceof HttpException) return errorForStatus(error.getStatus());
    // Body parser errors occur before controller execution. Never reflect their body/message.
    if (error && typeof error === 'object' && 'type' in error) {
      if (error.type === 'entity.too.large') return new ApiException('PAYLOAD_TOO_LARGE');
      if (error.type === 'entity.parse.failed') return new ApiException('BAD_REQUEST');
      if (error.type === 'encoding.unsupported' || error.type === 'charset.unsupported') {
        return new ApiException('UNSUPPORTED_MEDIA_TYPE');
      }
    }
    const cause = error && typeof error === 'object' && 'cause' in error ? error.cause : error;
    if (cause && typeof cause === 'object' && 'code' in cause) {
      if (cause.code === '23505') return new ApiException('CONFLICT');
      if (cause.code === '23514' || cause.code === '23503')
        return new ApiException('VALIDATION_FAILED');
    }
    return new ApiException('INTERNAL_ERROR');
  }
}
