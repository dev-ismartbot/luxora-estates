import { Body, Controller, Get, Inject, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import {
  AppointmentInputSchema,
  EnquiryInputSchema,
  NewsletterInputSchema,
  NewsletterSubscriptionResponseSchema,
  NewsletterTokenSchema,
  NewsletterActionResponseSchema,
  NewsletterAdminPageSchema,
  NewsletterAdminQuerySchema,
  NewsletterCampaignInputSchema,
  NewsletterCampaignSchema,
  PublicFormReceiptSchema,
  z,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { ApiException } from '../http/api-exception.js';
import { Public, Roles } from '../security/authorization.js';
import type { ApiRequest } from '../http/request.js';
import { PublicFormsService } from './public-forms.service.js';
import { PublicWriteRateGuard } from './public-write-rate.guard.js';
import { NewsletterService } from './newsletter.service.js';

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

function campaignIdempotencyKey(request: ApiRequest) {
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
  constructor(
    @Inject(PublicFormsService) private readonly forms: PublicFormsService,
    @Inject(NewsletterService) private readonly newsletterFlow: NewsletterService,
  ) {}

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

  @Post('newsletter/confirm')
  @Serialize(NewsletterActionResponseSchema)
  confirm(@Body(new ZodValidationPipe(NewsletterTokenSchema)) body: { token: string }) {
    return this.newsletterFlow.confirm(body.token);
  }

  @Post('newsletter/unsubscribe')
  @Serialize(NewsletterActionResponseSchema)
  unsubscribe(
    @Query('token') token: string | undefined,
    @Body() body: { token?: string } | undefined,
  ) {
    const candidate = token ?? body?.token;
    if (!candidate || candidate.length > 2048) throw new ApiException('BAD_REQUEST');
    return this.newsletterFlow.unsubscribe(candidate);
  }

  @Get('admin/newsletter/subscribers')
  @Roles('admin')
  @Serialize(NewsletterAdminPageSchema)
  subscribers(
    @Query(new ZodValidationPipe(NewsletterAdminQuerySchema))
    query: z.infer<typeof NewsletterAdminQuerySchema>,
  ) {
    return this.newsletterFlow.adminPage(query.page, query.limit, query.search);
  }

  @Get('admin/newsletter/campaigns')
  @Roles('admin')
  @Serialize(z.array(NewsletterCampaignSchema))
  campaigns() {
    return this.newsletterFlow.campaigns();
  }

  @Post('admin/newsletter/campaigns/test')
  @Roles('admin')
  @Serialize(NewsletterActionResponseSchema)
  testCampaign(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(NewsletterCampaignInputSchema))
    body: z.infer<typeof NewsletterCampaignInputSchema>,
  ) {
    return this.newsletterFlow.sendTestCampaign(body, request.principal!.id);
  }

  @Post('admin/newsletter/campaigns')
  @Roles('admin')
  @Serialize(NewsletterCampaignSchema)
  campaign(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(NewsletterCampaignInputSchema))
    body: z.infer<typeof NewsletterCampaignInputSchema>,
  ) {
    return this.newsletterFlow.createCampaign(
      body,
      request.principal!.id,
      campaignIdempotencyKey(request),
    );
  }
}
