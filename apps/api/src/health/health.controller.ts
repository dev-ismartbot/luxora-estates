import { Controller, Get, Inject } from '@nestjs/common';
import { HealthResponseSchema, ReadinessDataSchema, z } from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { ApiException } from '../http/api-exception.js';
import { Serialize } from '../http/response.interceptor.js';
import { ApiConfig } from '../config/config.module.js';
import { sql } from 'drizzle-orm';
import { Public, Roles } from '../security/authorization.js';

@Controller('health')
@Public()
export class HealthController {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(ApiConfig) private readonly config: ApiConfig,
  ) {}

  @Get()
  @Serialize(HealthResponseSchema.shape.data)
  getHealth() {
    return { status: 'ok' };
  }

  @Get('diagnostics')
  @Roles('admin')
  @Serialize(
    z.object({
      database: z.boolean(),
      authConfigured: z.boolean(),
      emailConfigured: z.boolean(),
      chatConfigured: z.boolean(),
      paymentsConfigured: z.boolean(),
      mediaConfigured: z.boolean(),
      freeAllowanceConfigured: z.boolean(),
      proxyTrustConfigured: z.boolean(),
      tlsPolicy: z.string(),
    }),
  )
  async diagnostics() {
    const env = this.config.values;
    const database = await this.database.isReady();
    let freeAllowanceConfigured = false;
    if (database) {
      const result = await this.database.db.execute(
        sql`select value from system_settings where key='FREE_PROPERTY_LIMIT'`,
      );
      freeAllowanceConfigured = typeof result.rows[0]?.value === 'number';
    }
    return {
      database,
      authConfigured: env.AUTH_ENABLED && !!env.JWT_SECRET,
      emailConfigured: !!env.RESEND_API_KEY && !!env.EMAIL_FROM,
      chatConfigured: env.CHAT_PROVIDER === 'groq' ? !!env.GROQ_API_KEY : !!env.OLLAMA_BASE_URL,
      paymentsConfigured: !!env.RAZORPAY_KEY_ID && !!env.RAZORPAY_KEY_SECRET,
      mediaConfigured:
        env.MEDIA_STORAGE_DRIVER === 'local'
          ? env.APP_ENV === 'local'
          : !!env.SUPABASE_URL && !!env.SUPABASE_SERVICE_ROLE_KEY && !!env.SUPABASE_MEDIA_BUCKET,
      freeAllowanceConfigured,
      proxyTrustConfigured: !!env.TRUST_PROXY_CIDRS,
      tlsPolicy: env.DB_TLS_CA_FILE
        ? 'verified-custom-ca'
        : env.DB_TLS_REQUIRED === 'true'
          ? 'verified-system-ca'
          : 'connection-url-policy',
    };
  }
  @Get('ready')
  @Serialize(ReadinessDataSchema)
  async getReadiness() {
    if (!(await this.database.isReady())) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return { status: 'ready' };
  }
}
