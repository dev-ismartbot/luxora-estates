import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  FreeLimitUpdateSchema,
  PlanCreateSchema,
  PlanPatchSchema,
  PlanSchema,
  PlanSettingsSchema,
  z,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { Public, Roles } from '../security/authorization.js';
import { SubscriptionService } from './subscription.service.js';

@Controller('subscription')
@Public()
export class SubscriptionController {
  constructor(@Inject(SubscriptionService) private readonly service: SubscriptionService) {}
  @Get('plans')
  @Serialize(z.array(PlanSchema))
  plans() {
    return this.service.activePlans();
  }
  @Get('admin/plans')
  @Roles('admin')
  @Serialize(z.array(PlanSchema))
  adminPlans() {
    return this.service.adminPlans();
  }
  @Post('admin/plans')
  @Roles('admin')
  @Serialize(PlanSchema)
  create(
    @Body(new ZodValidationPipe(PlanCreateSchema))
    body: Parameters<SubscriptionService['createPlan']>[0],
  ) {
    return this.service.createPlan(body);
  }
  @Patch('admin/plans/:id')
  @Roles('admin')
  @Serialize(PlanSchema)
  update(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(PlanPatchSchema))
    body: Parameters<SubscriptionService['updatePlan']>[1],
  ) {
    return this.service.updatePlan(id, body);
  }
  @Delete('admin/plans/:id')
  @Roles('admin')
  @HttpCode(204)
  async remove(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    await this.service.deletePlan(id);
  }
  @Get('admin/settings')
  @Roles('admin')
  @Serialize(PlanSettingsSchema)
  settings() {
    return this.service.settings();
  }
  @Post('admin/settings')
  @Roles('admin')
  @HttpCode(200)
  @Serialize(PlanSettingsSchema)
  async updateSettings(
    @Body(new ZodValidationPipe(FreeLimitUpdateSchema)) body: { value: number },
  ) {
    return this.service.updateSettings(body.value);
  }
}
