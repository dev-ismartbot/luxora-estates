import { Controller, Get } from '@nestjs/common';
import { HealthResponseSchema, type HealthResponse } from '@luxora/contracts';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    // Liveness only: this skeleton does not claim database/provider readiness.
    return HealthResponseSchema.parse({ data: { status: 'ok' } });
  }
}
