import { Global, Module, type DynamicModule } from '@nestjs/common';
import { ApiEnvironmentSchema, formatEnvironmentError } from '@luxora/contracts';

export function parseApiEnvironment(input: unknown) {
  const result = ApiEnvironmentSchema.safeParse(input);
  if (!result.success) {
    throw new Error(`Invalid API configuration: ${formatEnvironmentError(result.error.issues)}`);
  }
  return Object.freeze({
    ...result.data,
    FRONTEND_URL: new URL(result.data.FRONTEND_URL ?? 'http://localhost:3000').origin,
  });
}

export type ApiEnvironment = ReturnType<typeof parseApiEnvironment>;

export class ApiConfig {
  constructor(readonly values: ApiEnvironment) {}
}

@Global()
@Module({})
export class ApiConfigModule {
  static register(input: unknown): DynamicModule {
    return {
      module: ApiConfigModule,
      providers: [{ provide: ApiConfig, useValue: new ApiConfig(parseApiEnvironment(input)) }],
      exports: [ApiConfig],
    };
  }
}
