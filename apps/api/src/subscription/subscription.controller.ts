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
  Req,
  Res,
} from '@nestjs/common';
import {
  FreeLimitUpdateSchema,
  PlanCreateSchema,
  PlanPatchSchema,
  PlanSchema,
  PlanSettingsSchema,
  CreatePaymentOrderSchema,
  VerifyPaymentSchema,
  PaymentOrderResponseSchema,
  UnresolvedPaymentOrderSchema,
  z,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { Public, Roles } from '../security/authorization.js';
import { SubscriptionService } from './subscription.service.js';
import { PaymentService } from './payment.service.js';
import type { ApiRequest } from '../http/request.js';
import { ApiException } from '../http/api-exception.js';

@Controller('subscription')
@Public()
export class SubscriptionController {
  constructor(
    @Inject(SubscriptionService) private readonly service: SubscriptionService,
    @Inject(PaymentService) private readonly payments: PaymentService,
  ) {}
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

  @Post('create-order')
  @Roles('individual', 'builder', 'admin')
  @Serialize(PaymentOrderResponseSchema)
  async createOrder(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
    @Body(new ZodValidationPipe(CreatePaymentOrderSchema)) body: { planId: string },
  ) {
    const values = request.rawHeaders
      .map((value, index) =>
        index % 2 === 0 && value.toLowerCase() === 'idempotency-key'
          ? request.rawHeaders[index + 1]
          : null,
      )
      .filter((value): value is string => Boolean(value));
    if (values.length !== 1 || !/^[A-Za-z0-9._:-]{16,200}$/.test(values[0]!))
      throw new ApiException('BAD_REQUEST');
    const result = await this.payments.createOrder(request.principal!.id, body.planId, values[0]!);
    response.status(result.replayed ? 200 : 201);
    return result.value;
  }

  @Post('verify')
  @Roles('individual', 'builder', 'admin')
  @Serialize(
    z.union([
      z.object({
        orderId: z.uuid(),
        status: z.literal('applied'),
        alreadyApplied: z.boolean(),
        subscription: z.object({
          planId: z.uuid(),
          propertyLimit: z.number().int(),
          expiresAt: z.string().datetime(),
        }),
      }),
      z.object({ orderId: z.uuid(), status: z.literal('pending'), retryable: z.literal(true) }),
    ]),
  )
  async verify(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
    @Body(new ZodValidationPipe(VerifyPaymentSchema)) body: z.infer<typeof VerifyPaymentSchema>,
  ) {
    const result = await this.payments.verify(request.principal!.id, body);
    response.status(result.status === 'pending' ? 202 : 200);
    return result;
  }

  @Get('orders/unresolved')
  @Roles('individual', 'builder', 'admin')
  @Serialize(z.array(UnresolvedPaymentOrderSchema))
  unresolved(@Req() request: ApiRequest) {
    return this.payments.unresolved(request.principal!.id);
  }

  @Post('upgrade')
  @Roles('individual', 'builder', 'admin')
  upgrade() {
    return this.payments.directUpgradeDisabled();
  }
}
