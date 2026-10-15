import { type PipeTransform } from '@nestjs/common';
import type { ZodType } from '@luxora/contracts';
import { ApiException, type ValidationFields } from './api-exception.js';

export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fields: ValidationFields = {};
    for (const issue of result.error.issues) {
      const rawPath = issue.path.join('.');
      const path = /^[A-Za-z0-9_.]{1,120}$/.test(rawPath) ? rawPath : 'request';
      const message =
        issue.code === 'unrecognized_keys' ? 'Unknown fields are not allowed.' : 'Invalid value.';
      // Do not reflect submitted values, arbitrary record keys or custom validator messages.
      Object.defineProperty(fields, path, {
        value: [message],
        enumerable: true,
        configurable: true,
      });
    }
    throw new ApiException('VALIDATION_FAILED', fields);
  }
}
