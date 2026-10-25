import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Delete,
  Req,
  HttpCode,
} from '@nestjs/common';
import {
  z,
  OrganizationInputSchema,
  DevelopmentInputSchema,
  BuildingInputSchema,
  UnitTypeInputSchema,
  AssetInputSchema,
} from '@luxora/contracts';
import { Roles } from '../security/authorization.js';
import { Serialize } from '../http/response.interceptor.js';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import type { ApiRequest } from '../http/request.js';
import { InventoryService } from './inventory.service.js';

const DraftSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  propertyId: z.uuid().optional(),
  payload: z.record(z.string(), z.unknown()),
  version: z.number().int().positive().optional(),
});
@Controller('inventory')
@Roles('builder', 'admin')
export class InventoryController {
  constructor(@Inject(InventoryService) private readonly inventory: InventoryService) {}
  @Get() @Serialize(z.unknown()) summary(@Req() r: ApiRequest) {
    return this.inventory.summary(r.principal!.id);
  }
  @Post('organizations') @Serialize(z.unknown()) organization(
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(OrganizationInputSchema))
    input: z.infer<typeof OrganizationInputSchema>,
  ) {
    return this.inventory.createOrganization(r.principal!.id, input);
  }
  @Post('offices') @Serialize(z.unknown()) office(
    @Req() r: ApiRequest,
    @Body(
      new ZodValidationPipe(
        z.strictObject({
          organizationId: z.uuid(),
          name: z.string().trim().min(1).max(160),
          country: z.string().trim().min(1).max(100),
          city: z.string().trim().min(1).max(200),
          cityId: z.uuid().optional(),
          address: z.string().trim().max(500).optional(),
          phone: z.string().trim().max(40).optional(),
        }),
      ),
    )
    input: {
      organizationId: string;
      name: string;
      country: string;
      city: string;
      cityId?: string;
      address?: string;
      phone?: string;
    },
  ) {
    return this.inventory.createOffice(r.principal!.id, input);
  }
  @Post('developments') @Serialize(z.unknown()) development(
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(DevelopmentInputSchema))
    input: z.infer<typeof DevelopmentInputSchema>,
  ) {
    return this.inventory.createDevelopment(r.principal!.id, input);
  }
  @Post('buildings') @Serialize(z.unknown()) building(
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(BuildingInputSchema)) input: z.infer<typeof BuildingInputSchema>,
  ) {
    return this.inventory.createBuilding(r.principal!.id, input);
  }
  @Post('unit-types') @Serialize(z.unknown()) unitType(
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(UnitTypeInputSchema)) input: z.infer<typeof UnitTypeInputSchema>,
  ) {
    return this.inventory.createUnitType(r.principal!.id, input);
  }
  @Post('assets') @Serialize(z.unknown()) asset(
    @Req() r: ApiRequest,
    @Body(new ZodValidationPipe(AssetInputSchema)) input: z.infer<typeof AssetInputSchema>,
  ) {
    return this.inventory.createAsset(r.principal!.id, input);
  }
  @Get('drafts') @Serialize(z.unknown()) drafts(@Req() r: ApiRequest) {
    return this.inventory.drafts(r.principal!.id);
  }
  @Get('drafts/:id') @Serialize(z.unknown()) draft(
    @Req() r: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
  ) {
    return this.inventory.draft(r.principal!.id, id);
  }
  @Put('drafts/:id') @Serialize(z.unknown()) save(
    @Req() r: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(DraftSchema)) input: z.infer<typeof DraftSchema>,
  ) {
    return this.inventory.saveDraft(r.principal!.id, id, input);
  }
  @Delete('drafts/:id') @HttpCode(204) remove(
    @Req() r: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
  ) {
    return this.inventory.deleteDraft(r.principal!.id, id);
  }
}
