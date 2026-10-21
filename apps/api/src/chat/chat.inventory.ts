import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, notInArray, isNull, lte, sql, type SQL } from 'drizzle-orm';
import {
  PropertyCardSchema,
  PropertyDetailSchema,
  type ChatFilters,
  type PropertyDetail,
} from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { properties, users } from '../db/schema.js';
import { PropertiesService } from '../properties/properties.service.js';
import { ApiException } from '../http/api-exception.js';
import { amenity, normalize, type Location } from './chat.interpretation.js';

const visible = () =>
  and(
    eq(properties.status, 'available'),
    sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
    isNull(properties.deletedAt),
    eq(users.role, 'builder'),
    isNull(users.deletedAt),
  );
// Exact recorded feature matching with explicit, documented spelling aliases only.
const featureName = sql`case lower(btrim(feature)) when 'swimming pool' then 'pool' when 'swimming pools' then 'pool' when 'pools' then 'pool' when 'fitness center' then 'gym' when 'fitness centre' then 'gym' when 'gyms' then 'gym' when 'car parking' then 'parking' when 'gardens' then 'garden' else lower(btrim(feature)) end`;
const hasFeature = (name: string) =>
  sql`exists (select 1 from jsonb_array_elements_text(coalesce(${properties.features}, '[]'::jsonb)) as feature where ${featureName} = ${amenity(name)})`;

export function cardFromDetail(detail: PropertyDetail) {
  const {
    id,
    title,
    propertyType,
    listingType,
    city,
    country,
    bedrooms,
    bathrooms,
    price,
    legacyPriceText,
    builder,
    createdAt,
  } = detail;
  return PropertyCardSchema.parse({
    id,
    title,
    propertyType,
    listingType,
    city,
    country,
    bedrooms,
    bathrooms,
    price,
    legacyPriceText,
    builder,
    createdAt,
    coverMedia: detail.media[0] ?? null,
  });
}

@Injectable()
export class ChatInventory {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(PropertiesService) private readonly propertiesService: PropertiesService,
  ) {}
  async locations(): Promise<Location[]> {
    return this.database.db
      .selectDistinct({ city: properties.city, country: properties.country })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(visible())
      .orderBy(asc(properties.city), asc(properties.country));
  }
  async validateLocation(filters: ChatFilters, locations: Location[]) {
    const matches = locations.filter(
      (v) =>
        (!filters.city || normalize(v.city) === normalize(filters.city)) &&
        (!filters.country || normalize(v.country) === normalize(filters.country)),
    );
    if ((filters.city || filters.country) && !matches.length)
      return 'I could not verify that location in the available inventory. Which listed city or country would you like to search?';
    if (
      filters.city &&
      !filters.country &&
      new Set(matches.map((v) => normalize(v.country))).size > 1
    )
      return 'That city name exists in more than one country in our inventory. Which country do you mean?';
    if (matches[0] && filters.city) {
      filters.city = matches[0].city;
      filters.country = matches[0].country;
    }
    if (filters.country && matches[0]) filters.country = matches[0].country;
    return undefined;
  }
  async validateAmenities(filters: ChatFilters) {
    for (const feature of filters.required) {
      const [recorded] = await this.database.db
        .select({ id: properties.id })
        .from(properties)
        .innerJoin(users, eq(properties.ownerId, users.id))
        .where(and(visible(), hasFeature(feature)))
        .limit(1);
      if (!recorded)
        return `The available inventory does not verify the required amenity “${feature}”. Would you like to remove that requirement or search for a different recorded amenity?`;
    }
    return undefined;
  }
  async search(filters: ChatFilters, excludeIds: string[] = []) {
    const conditions: SQL[] = [visible()!];
    for (const key of ['city', 'country', 'propertyType', 'listingType'] as const)
      if (filters[key])
        conditions.push(sql`lower(btrim(${properties[key]})) = ${normalize(filters[key]!)}`);
    if (filters.minBedrooms !== undefined)
      conditions.push(gte(properties.bedrooms, filters.minBedrooms));
    if (filters.maxBedrooms !== undefined)
      conditions.push(lte(properties.bedrooms, filters.maxBedrooms));
    for (const name of filters.required) conditions.push(hasFeature(name));
    for (const name of filters.excluded) conditions.push(sql`not (${hasFeature(name)})`);
    if (excludeIds.length) conditions.push(notInArray(properties.id, excludeIds));
    if (filters.minPriceInr || filters.maxPriceInr) {
      const { ratesToInr } = await this.propertiesService.exchangeRateSummary();
      const rate = sql`case ${properties.priceCurrency} when 'INR' then 1::numeric when 'USD' then ${ratesToInr.USD}::numeric when 'EUR' then ${ratesToInr.EUR}::numeric when 'GBP' then ${ratesToInr.GBP}::numeric when 'AED' then ${ratesToInr.AED}::numeric end`;
      // Do not silently discard otherwise eligible foreign-price inventory when a rate is missing.
      const [missing] = await this.database.db
        .select({ id: properties.id })
        .from(properties)
        .innerJoin(users, eq(properties.ownerId, users.id))
        .where(
          and(
            ...conditions,
            sql`${properties.priceMode} in ('fixed','starting','range')`,
            sql`${rate} is null`,
          ),
        )
        .limit(1);
      if (missing) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      const amount = sql`(case when ${properties.priceMode} = 'range' then ${properties.priceMinimum} else ${properties.priceAmount} end) * (${rate})`;
      conditions.push(sql`${properties.priceMode} in ('fixed','starting','range')`);
      if (filters.minPriceInr) conditions.push(sql`${amount} >= ${filters.minPriceInr}::numeric`);
      if (filters.maxPriceInr) conditions.push(sql`${amount} <= ${filters.maxPriceInr}::numeric`);
    }
    const preference = filters.preferred.length
      ? sql.join(
          filters.preferred.map((name) => sql`case when ${hasFeature(name)} then 1 else 0 end`),
          sql` + `,
        )
      : sql`0::integer`;
    const ids = await this.database.db
      .select({ id: properties.id })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(and(...conditions))
      .orderBy(sql`(${preference}) desc`, sql`${properties.createdAt} desc`, asc(properties.id))
      .limit(8);
    return this.details(ids.map((v) => v.id));
  }
  async details(ids: string[]): Promise<PropertyDetail[]> {
    const output: PropertyDetail[] = [];
    for (const id of [...new Set(ids)].slice(0, 8)) {
      try {
        output.push(PropertyDetailSchema.parse(await this.propertiesService.propertyDetail(id)));
      } catch (error) {
        if (!(error instanceof ApiException) || error.code !== 'NOT_FOUND') throw error;
      }
    }
    return output;
  }
  async recheck(items: PropertyDetail[]) {
    if (!items.length) return items;
    const rows = await this.database.db
      .select({ id: properties.id })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(
        and(
          visible(),
          inArray(
            properties.id,
            items.map((v) => v.id),
          ),
        ),
      );
    const ids = new Set(rows.map((v) => v.id));
    return items.filter((v) => ids.has(v.id));
  }
}
