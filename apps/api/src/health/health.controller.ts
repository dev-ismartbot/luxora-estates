import { Controller, Get, Inject } from '@nestjs/common';
import { HealthResponseSchema, ReadinessDataSchema } from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { ApiException } from '../http/api-exception.js';
import { Serialize } from '../http/response.interceptor.js';
import { Public } from '../security/authorization.js';

@Controller('health')
@Public()
export class HealthController {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  @Get()
  @Serialize(HealthResponseSchema.shape.data)
  getHealth() {
    return { status: 'ok' };
  }

  @Get('ready')
  @Serialize(ReadinessDataSchema)
  async getReadiness() {
    if (!(await this.database.isReady())) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return { status: 'ready' };
  }
}
