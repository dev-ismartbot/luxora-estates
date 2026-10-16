import { Body, Controller, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import {
  AppointmentInputSchema,
  EnquiryInputSchema,
  NewsletterInputSchema,
  NewsletterSubscriptionResponseSchema,
  PublicFormReceiptSchema,
  z,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { ApiException } from '../http/api-exception.js';
import { Public } from '../security/authorization.js';
import type { ApiRequest } from '../http/request.js';
import { PublicFormsService } from './public-forms.service.js';
import { PublicWriteRateGuard } from './public-write-rate.guard.js';

function idempotencyKey(request: ApiRequest) {
  const values = request.rawHeaders
    .map((value, index) =>
      index % 2 === 0 && value.toLowerCase() === 'idempotency-key'
        ? request.rawHeaders[index + 1]
        : null,
    )
    .filter((value): value is string => Boolean(value));
  if (values.length !== 1 || !/^[A-Za-z0-9._:-]{16,200}$/.test(values[0]!))
    throw new ApiException('BAD_REQUEST');
  return values[0]!;
}

@Controller()
@Public()
@UseGuards(PublicWriteRateGuard)
export class PublicFormsController {
  constructor(@Inject(PublicFormsService) private readonly forms: PublicFormsService) {}

  @Post('enquiries')
  @Serialize(PublicFormReceiptSchema)
  async enquiry(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
    @Body(new ZodValidationPipe(EnquiryInputSchema)) body: z.infer<typeof EnquiryInputSchema>,
  ) {
    const result = await this.forms.createEnquiry(body, idempotencyKey(request));
    response.status(result.status);
    return result.value;
  }

  @Post('appointments')
  @Serialize(PublicFormReceiptSchema)
  async appointment(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
    @Body(new ZodValidationPipe(AppointmentInputSchema))
    body: z.infer<typeof AppointmentInputSchema>,
  ) {
    const result = await this.forms.createAppointment(body, idempotencyKey(request));
    response.status(result.status);
    return result.value;
  }

  @Post('newsletter/subscriptions')
  @Serialize(NewsletterSubscriptionResponseSchema)
  async newsletter(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
    @Body(new ZodValidationPipe(NewsletterInputSchema)) body: z.infer<typeof NewsletterInputSchema>,
  ) {
    const result = await this.forms.subscribe(body, idempotencyKey(request));
    response.status(result.status);
    return result.value;
  }
}
