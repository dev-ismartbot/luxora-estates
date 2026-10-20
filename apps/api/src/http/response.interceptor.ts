import {
  Inject,
  Injectable,
  SetMetadata,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, type Observable } from 'rxjs';
import type { ZodType } from '@luxora/contracts';
import { ApiException } from './api-exception.js';

const RESPONSE_SCHEMA = Symbol('RESPONSE_SCHEMA');
const MANUAL_RESPONSE = Symbol('MANUAL_RESPONSE');

// Schema describes data only; its object fields are the response allowlist.
export const Serialize = (schema: ZodType) => SetMetadata(RESPONSE_SCHEMA, schema);
// Reserved for explicit redirects/SSE handlers, which own their serialization and lifecycle.
export const ManualResponse = () => SetMetadata(MANUAL_RESPONSE, true);

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(MANUAL_RESPONSE, targets)) return next.handle();
    const schema = this.reflector.getAllAndOverride<ZodType>(RESPONSE_SCHEMA, targets);
    return next.handle().pipe(
      map((value: unknown) => {
        if (context.switchToHttp().getResponse<{ statusCode: number }>().statusCode === 204)
          return undefined;
        if (!schema) throw new ApiException('INTERNAL_ERROR');
        const result = schema.safeParse(value);
        if (!result.success) throw new ApiException('INTERNAL_ERROR');
        return { data: result.data };
      }),
    );
  }
}
