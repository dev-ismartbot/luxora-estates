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
  type PropertyInput,
  type PropertySearchQuery,
} from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { Public, Roles } from '../security/authorization.js';
import type { ApiRequest } from '../http/request.js';
import { PropertiesService } from './properties.service.js';

@Controller('properties')
@Public()
export class PropertiesController {
  constructor(@Inject(PropertiesService) private readonly properties: PropertiesService) {}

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
  ) {
    return this.properties.maximumPrice(country, city, propertyType);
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
  @Serialize(z.array(PropertyCardSchema))
  builderProperties(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.builderProperties(id);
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

  @Get('my-properties')
  @Roles('individual', 'builder', 'admin')
  @Serialize(z.array(OwnedPropertySchema))
  mine(@Req() request: ApiRequest) {
    return this.properties.mine(request.principal!.id);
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
  pendingRequests() {
    return this.properties.pendingRequests();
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
  approveListing(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.reviewListing(id, 'approve');
  }

  @Patch('admin/reject/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  rejectListing(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.reviewListing(id, 'reject');
  }

  @Patch('admin/approve-edit/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  approveEdit(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.reviewEdit(id, 'approve');
  }

  @Delete('admin/reject-edit/:id')
  @Roles('admin')
  @HttpCode(204)
  @Serialize(OwnedPropertySchema)
  rejectEdit(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.reviewEdit(id, 'reject');
  }

  @Delete('admin/approve-delete/:id')
  @Roles('admin')
  @HttpCode(204)
  @Serialize(OwnedPropertySchema)
  approveDeletion(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.reviewDeletion(id, 'approve');
  }

  @Patch('admin/reject-delete/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  rejectDeletion(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.reviewDeletion(id, 'reject');
  }

  // Deliberately API-only; moderation UI must use the review workflow.
  @Patch('admin/direct-update/:id')
  @Roles('admin')
  @Serialize(OwnedPropertySchema)
  directAdminUpdate(
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(PropertyInputSchema)) input: PropertyInput,
  ) {
    return this.properties.directAdminUpdate(id, input);
  }

  @Delete('admin/direct-delete/:id')
  @Roles('admin')
  @HttpCode(204)
  @Serialize(OwnedPropertySchema)
  directAdminDelete(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.directAdminDelete(id);
  }

  @Get(':id')
  @Serialize(PropertyDetailSchema)
  detail(@Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.properties.propertyDetail(id);
  }
}
