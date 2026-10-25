import { Module, Controller, Get, Query, Inject } from '@nestjs/common';
import { CityLocationsSchema, CountryLocationsSchema, z } from '@luxora/contracts';
import { LocationsService } from './locations.service.js';
import { Public } from '../security/authorization.js';
import { Serialize } from '../http/response.interceptor.js';
import { ZodValidationPipe } from '../http/validation.pipe.js';

@Controller('locations')
@Public()
class LocationsController {
  constructor(@Inject(LocationsService) private readonly locations: LocationsService) {}
  @Get('cities')
  @Serialize(CityLocationsSchema)
  cities(
    @Query(
      new ZodValidationPipe(
        z.strictObject({
          q: z.string().trim().min(2).max(120),
          country: z.string().trim().min(1).max(120).optional(),
        }),
      ),
    )
    query: {
      q: string;
      country?: string;
    },
  ) {
    return this.locations.suggestions(query.q, query.country);
  }

  @Get('countries')
  @Serialize(CountryLocationsSchema)
  countries(
    @Query(new ZodValidationPipe(z.strictObject({ q: z.string().trim().min(2).max(120) })))
    query: {
      q: string;
    },
  ) {
    return this.locations.countrySuggestions(query.q);
  }
}

@Module({
  controllers: [LocationsController],
  providers: [LocationsService],
  exports: [LocationsService],
})
export class LocationsModule {}
