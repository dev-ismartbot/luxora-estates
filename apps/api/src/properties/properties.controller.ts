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
  Query,
  Req,
} from '@nestjs/common';
import {
  AdminPendingRequestsSchema,
  BuilderViewingRequestsPageSchema,
  BuilderViewingRequestStatusSchema,
  BuilderViewingRequestStatusResultSchema,
  AdminDashboardSchema,
  CitiesSchema,
  CountriesSchema,
  DeleteRequestSchema,
  ExchangeRatesSchema,
  MaxPriceSchema,
  PropertyCardSchema,
  PropertyDetailSchema,
  PropertySearchQuerySchema,
  PropertySearchResultSchema,
  PropertyStatsSchema,
  PropertyAllowanceSchema,
  OwnedPropertySchema,
  PropertyInputSchema,
  z,
  ListingLifecycleSchema,
  ReviewDecisionSchema,
  type PropertyInput,
  type PropertySearchQuery,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { Public, Roles } from '../security/authorization.js';
import type { ApiRequest } from '../http/request.js';
import { PropertiesService } from './properties.service.js';

const BuilderPropertiesPageQuerySchema = z
  .strictObject({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  })
  .refine((query) => (query.page === undefined) === (query.limit === undefined), {
    message: 'Page and limit must be supplied together.',
  })
  .refine(
    (query) => query.page === undefined || Number.isSafeInteger((query.page - 1) * query.limit!),
    { message: 'Page offset is out of range.' },
  );

@Controller('properties')
@Public()
export class PropertiesController {
  constructor(@Inject(PropertiesService) private readonly properties: PropertiesService) {}
  @Get(':id/history')
  @Roles('builder', 'admin')
  @Serialize(z.unknown())
  history(@Req() request: ApiRequest, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.history(request.principal!.id, id, request.principal!.role === 'admin');
  }
  @Patch(':id/lifecycle')
  @Roles('builder', 'admin')
  @Serialize(OwnedPropertySchema)
  lifecycle(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(ListingLifecycleSchema))
    input: z.infer<typeof ListingLifecycleSchema>,
  ) {
    return this.properties.lifecycle(
      request.principal!.id,
      id,
      input,
      request.principal!.role === 'admin',
    );
  }

  @Get('exchange-rates')
  @Serialize(ExchangeRatesSchema)
  exchangeRates() {
    return this.properties.exchangeRateSummary();
  }

  @Get('search')
  @Serialize(PropertySearchResultSchema)
  search(@Query(new ZodValidationPipe(PropertySearchQuerySchema)) query: PropertySearchQuery) {
    return this.properties.search(query);
  }

  @Get('max-price')
  @Serialize(MaxPriceSchema)
  maximumPrice(
    @Query('country') country?: string,
    @Query('city') city?: string,
    @Query('propertyType') propertyType?: string,
    @Query('cityId', new ZodValidationPipe(z.uuid().optional())) cityId?: string,
  ) {
    return this.properties.maximumPrice(country, city, propertyType, cityId);
  }

  @Get('countries')
  @Serialize(CountriesSchema)
  countries() {
    return this.properties.countries();
  }

  @Get('cities')
  @Serialize(CitiesSchema)
  cities(@Query('country') country?: string) {
    return this.properties.searchOptions(country);
  }

  @Get('stats')
  @Serialize(PropertyStatsSchema)
  stats() {
    return this.properties.discoveryStats();
  }

  @Get('admin/stats')
  @Roles('admin')
  @Serialize(AdminDashboardSchema)
  adminStats() {
    return this.properties.adminDashboard();
  }

  @Get('builders/:id')
  @Serialize(z.union([z.array(PropertyCardSchema), PropertySearchResultSchema]))
  builderProperties(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Query(new ZodValidationPipe(BuilderPropertiesPageQuerySchema))
    query: { page?: number; limit?: number },
  ) {
    return this.properties.builderProperties(id, query);
  }

  @Get()
  @Serialize(z.array(PropertyCardSchema))
  allVisible() {
    return this.properties.visibleProperties();
  }

  @Post()
  @Roles('builder')
  @Serialize(OwnedPropertySchema)
  create(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(PropertyInputSchema)) input: PropertyInput,
  ) {
    return this.properties.create(request.principal!.id, input);
  }

  @Get('management-page')
  @Roles('builder', 'admin')
  @Serialize(
    z.object({
      items: z.array(OwnedPropertySchema),
      pagination: z.object({ page: z.number(), limit: z.number(), total: z.number() }),
    }),
  )
  managementPage(
    @Req() request: ApiRequest,
    @Query(
      new ZodValidationPipe(
        z.strictObject({
          page: z.coerce.number().int().min(1).max(100000).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(50),
          status: z
            .enum([
              'pending',
              'available',
              'under_offer',
              'sold',
              'withdrawn',
              'expired',
              'rejected',
              'deletion_pending',
            ])
            .optional(),
          q: z.string().trim().max(200).optional(),
        }),
      ),
    )
    query: { page: number; limit: number; status?: string; q?: string },
  ) {
    return this.properties.managementPage(
      request.principal!.id,
      query,
      request.principal!.role === 'admin',
    );
  }
  @Get('my-properties')
  @Roles('individual', 'builder', 'admin')
  @Serialize(z.array(OwnedPropertySchema))
  mine(@Req() request: ApiRequest) {
    return this.properties.mine(request.principal!.id);
  }

  @Get('my-viewing-requests')
  @Roles('builder')
  @Serialize(BuilderViewingRequestsPageSchema)
  viewingRequests(
    @Req() request: ApiRequest,
    @Query(
      new ZodValidationPipe(
        z.strictObject({
          page: z.coerce.number().int().min(1).max(100000).default(1),
          limit: z.coerce.number().int().min(1).max(50).default(20),
          status: z.enum(['to_contact', 'contacted', 'finished']).optional(),
        }),
      ),
    )
    query: { page: number; limit: number; status?: string },
  ) {
    return this.properties.viewingRequests(request.principal!.id, query);
  }

  @Patch('my-viewing-requests/:source/:id/status')
  @Roles('builder')
  @Serialize(BuilderViewingRequestStatusResultSchema)
  updateViewingRequestStatus(
    @Req() request: ApiRequest,
    @Param('source', new ZodValidationPipe(z.enum(['enquiry', 'appointment'])))
    source: 'enquiry' | 'appointment',
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(BuilderViewingRequestStatusSchema))
    input: z.infer<typeof BuilderViewingRequestStatusSchema>,
  ) {
    return this.properties.updateViewingRequestStatus(
      request.principal!.id,
      source,
      id,
      input.status,
    );
  }

  @Get('my-allowance')
  @Roles('builder')
  @Serialize(PropertyAllowanceSchema)
  allowance(@Req() request: ApiRequest) {
    return this.properties.allowanceSummary(request.principal!.id);
  }

  @Get('admin/pending')
  @Roles('admin')
  @Serialize(z.array(OwnedPropertySchema))
  pending() {
    return this.properties.pendingListings();
  }

  @Get('admin/active')
  @Roles('admin')
  @Serialize(z.array(OwnedPropertySchema))
  active() {
    return this.properties.activeListings();
  }

  @Get('admin/pending-requests')
  @Roles('admin')
  @Serialize(AdminPendingRequestsSchema)
  pendingRequests(
    @Query(
      new ZodValidationPipe(
        z.strictObject({
          page: z.coerce.number().int().min(1).max(100000).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(50),
        }),
      ),
    )
    query: {
      page: number;
      limit: number;
    },
  ) {
    return this.properties.pendingRequests(query.page, query.limit);
  }

  @Get(':id/owner')
  @Roles('builder')
  @Serialize(OwnedPropertySchema)
  async ownedForEdit(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
  ) {
    return this.properties.getOwned(request.principal!.id, id);
  }

  @Patch('request-edit/:id')
  @Roles('builder')
  @HttpCode(201)
  @Serialize(OwnedPropertySchema)
  async requestEdit(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(PropertyInputSchema)) input: PropertyInput,
  ) {
    return this.properties.requestEdit(request.principal!.id, id, input);
  }

  @Post('request-delete/:id')
  @Roles('builder')
  @Serialize(OwnedPropertySchema)
  requestDelete(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(DeleteRequestSchema)) input: z.infer<typeof DeleteRequestSchema>,
  ) {
    return this.properties.requestDelete(request.principal!.id, id, input.reason);
  }

  @Patch('admin/approve/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  approveListing(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(ReviewDecisionSchema.default({})))
    body: z.infer<typeof ReviewDecisionSchema>,
  ) {
    return this.properties.reviewListing(id, 'approve', r.principal!.id, body.reason);
  }

  @Patch('admin/reject/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  rejectListing(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(ReviewDecisionSchema.default({})))
    body: z.infer<typeof ReviewDecisionSchema>,
  ) {
    return this.properties.reviewListing(id, 'reject', r.principal!.id, body.reason);
  }

  @Patch('admin/approve-edit/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  approveEdit(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(ReviewDecisionSchema.default({})))
    body: z.infer<typeof ReviewDecisionSchema>,
  ) {
    return this.properties.reviewEdit(id, 'approve', r.principal!.id, body.reason);
  }

  @Delete('admin/reject-edit/:id')
  @Roles('admin')
  @HttpCode(204)
  @Serialize(OwnedPropertySchema)
  rejectEdit(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(ReviewDecisionSchema.default({})))
    body: z.infer<typeof ReviewDecisionSchema>,
  ) {
    return this.properties.reviewEdit(id, 'reject', r.principal!.id, body.reason);
  }

  @Delete('admin/approve-delete/:id')
  @Roles('admin')
  @HttpCode(204)
  @Serialize(OwnedPropertySchema)
  approveDeletion(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(ReviewDecisionSchema.default({})))
    body: z.infer<typeof ReviewDecisionSchema>,
  ) {
    return this.properties.reviewDeletion(id, 'approve', r.principal!.id, body.reason);
  }

  @Patch('admin/reject-delete/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  rejectDeletion(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(ReviewDecisionSchema.default({})))
    body: z.infer<typeof ReviewDecisionSchema>,
  ) {
    return this.properties.reviewDeletion(id, 'reject', r.principal!.id, body.reason);
  }

  // Deliberately API-only; moderation UI must use the review workflow.
  @Patch('admin/direct-update/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  directAdminUpdate(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(PropertyInputSchema)) input: PropertyInput,
  ) {
    return this.properties.directAdminUpdate(id, input, request.principal!.id);
  }

  @Delete('admin/direct-delete/:id')
  @Roles('admin')
  @HttpCode(204)
  @Serialize(OwnedPropertySchema)
  directAdminDelete(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
  ) {
    return this.properties.directAdminDelete(id, request.principal!.id);
  }

  @Get(':id')
  @Serialize(PropertyDetailSchema)
  detail(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.propertyDetail(id);
  }
}
