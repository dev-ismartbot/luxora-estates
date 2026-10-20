import { Controller, Delete, Get, HttpCode, Inject, Param, Post, Req, Res } from '@nestjs/common';
import { PropertyCardSchema, z } from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Serialize } from '../http/response.interceptor.js';
import { Roles } from '../security/authorization.js';
import type { ApiRequest } from '../http/request.js';
import { FavoritesService } from './favorites.service.js';

const FavoriteSchema = z.strictObject({ propertyId: z.uuid(), createdAt: z.iso.datetime() });
const FavoriteItemSchema = FavoriteSchema.extend({
  property: PropertyCardSchema.nullable(),
  unavailable: z.boolean(),
});

@Controller('favorites')
@Roles('individual', 'builder', 'admin')
export class FavoritesController {
  constructor(@Inject(FavoritesService) private readonly favorites: FavoritesService) {}

  @Get()
  @Serialize(z.array(FavoriteItemSchema))
  list(@Req() request: ApiRequest) {
    return this.favorites.list(request.principal!.id);
  }

  @Post(':propertyId')
  @Serialize(FavoriteSchema)
  add(
    @Req() request: ApiRequest,
    @Param('propertyId', new ZodValidationPipe(z.uuid())) propertyId: string,
    @Res({ passthrough: true }) response: { status: (status: number) => void },
  ) {
    return this.favorites.add(request.principal!.id, propertyId).then(({ favorite, created }) => {
      response.status(created ? 201 : 200);
      return favorite;
    });
  }

  @Delete(':propertyId')
  @HttpCode(204)
  remove(
    @Req() request: ApiRequest,
    @Param('propertyId', new ZodValidationPipe(z.uuid())) propertyId: string,
  ) {
    return this.favorites.remove(request.principal!.id, propertyId);
  }
}
