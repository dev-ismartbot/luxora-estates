import { HttpException } from '@nestjs/common';

const errors = {
  VALIDATION_FAILED: [400, 'Request validation failed.'],
  BAD_REQUEST: [400, 'Invalid request.'],
  UNAUTHENTICATED: [401, 'Authentication is required.'],
  INVALID_CREDENTIALS: [401, 'Email or password is incorrect.'],
  CSRF_FAILED: [403, 'Request verification failed. Reload and try again.'],
  OAUTH_FAILED: [401, 'External sign-in could not be completed.'],
  MFA_INVALID: [400, 'The authenticator code is invalid or already used.'],
  MFA_REQUIRED: [403, 'Complete administrator security verification.'],
  FORBIDDEN: [403, 'This action is not permitted.'],
  ORIGIN_FORBIDDEN: [403, 'This origin is not permitted.'],
  NOT_FOUND: [404, 'Resource not found.'],
  FAVORITE_NOT_FOUND: [404, 'Favorite was not found.'],
  CONFLICT: [409, 'The request conflicts with current state.'],
  PENDING_PAYMENT: [409, 'This account has a payment that must be resolved before deletion.'],
  EMAIL_IN_USE: [409, 'An account with this email already exists. Sign in or use another email.'],
  COMPANY_IN_USE: [409, 'A builder account already uses this company name.'],
  PAYLOAD_TOO_LARGE: [413, 'Request body is too large.'],
  UNSUPPORTED_MEDIA_TYPE: [415, 'Unsupported request content type.'],
  RATE_LIMITED: [429, 'Too many requests. Try again later.'],
  INTERNAL_ERROR: [500, 'An unexpected error occurred.'],
  BAD_GATEWAY: [502, 'An upstream service failed.'],
  DEPENDENCY_UNAVAILABLE: [503, 'A required service is unavailable.'],
  DIRECT_UPGRADE_DISABLED: [410, 'Complete payment verification to activate a plan.'],
} as const;

export type ApiErrorCode = keyof typeof errors;
export type ValidationFields = Record<string, string[]>;

export class ApiException extends HttpException {
  readonly code: ApiErrorCode;
  readonly fields?: ValidationFields;

  constructor(code: ApiErrorCode, fields?: ValidationFields) {
    const [status, message] = errors[code];
    super(message, status);
    this.code = code;
    this.fields = fields;
  }
}

export function errorForStatus(status: number): ApiException {
  if (status === 400) return new ApiException('BAD_REQUEST');
  const entry = Object.entries(errors).find(([, value]) => value[0] === status);
  return new ApiException((entry?.[0] as ApiErrorCode | undefined) ?? 'INTERNAL_ERROR');
}
