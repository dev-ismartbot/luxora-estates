import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, notInArray, isNull, lte, sql, type SQL } from 'drizzle-orm';
import {
  PropertyCardSchema,
  PropertyDetailSchema,
  type ChatFilters,
  type PropertyDetail,
} from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { properties, users, locationCities } from '../db/schema.js';
import { PropertiesService } from '../properties/properties.service.js';
import { ApiException } from '../http/api-exception.js';
import { amenity, normalize, locationName, type Location } from './chat.interpretation.js';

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
    const rows = await this.database.db
      .selectDistinct({
        city: properties.city,
        cityId: properties.cityId,
        region: locationCities.region,
        country: properties.country,
        company: users.company,
      })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .leftJoin(locationCities, eq(properties.cityId, locationCities.id))
      .where(visible())
      .orderBy(asc(properties.city), asc(properties.country));
    const legacyMatches = new Map<
      string,
      Awaited<ReturnType<typeof this.propertiesService.locations.exact>>
    >();
    for (const row of rows) {
      if (row.cityId) continue;
      const key = `${row.country}:${row.city}`;
      let matches = legacyMatches.get(key);
      if (!matches) {
        matches = await this.propertiesService.locations.exact(row.city, row.country);
        legacyMatches.set(key, matches);
      }
      if (matches.length === 1) {
        row.cityId = matches[0]!.id;
        row.city = matches[0]!.name;
        row.region = matches[0]!.region;
      }
    }
    const aliases = await this.propertiesService.locations.aliasesFor([
      ...new Set(rows.map((row) => row.cityId).filter((id): id is string => !!id)),
    ]);
    return rows.map((row) => ({
      ...row,
      aliases: aliases.find((item) => item.cityId === row.cityId)?.aliases ?? [],
    }));
  }
  async exactTitleIds(message: string): Promise<string[]> {
    const title = message
      .trim()
      .replace(/^(?:show(?: me)?(?: details for| details of)?|find|details for|details of)\s+/i, '')
      .replace(/^["“]|["”]$/g, '')
      .trim();
    if (!title) return [];
    const matches = await this.database.db
      .select({ id: properties.id })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(and(visible(), sql`lower(btrim(${properties.title})) = ${title.toLowerCase()}`))
      .orderBy(asc(properties.id))
      .limit(2);
    return matches.map((p) => p.id);
  }
  async validateLocation(filters: ChatFilters, locations: Location[]) {
    const matches = locations.filter(
      (v) =>
        (!filters.city ||
          v.aliases?.includes(normalize(filters.city)) ||
          locationName(v.city) === locationName(filters.city)) &&
        (!filters.country || locationName(v.country) === locationName(filters.country)) &&
        (!filters.region || normalize(v.region ?? '') === normalize(filters.region)),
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
      const identities = new Set(matches.map((v) => v.cityId ?? `${v.city}:${v.country}`));
      if (identities.size > 1)
        return 'That city name matches more than one location. Please specify the state or region and country.';
      filters.city = matches[0].city;
      filters.cityId = matches[0].cityId ?? undefined;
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
    if (filters.city || filters.cityId)
      conditions.push(
        this.propertiesService.locations.condition(
          filters.city ?? '',
          filters.country,
          filters.cityId,
        ),
      );
    if (filters.region && !filters.cityId)
      conditions.push(
        sql`${properties.cityId} in (select ${locationCities.id} from ${locationCities} where lower(${locationCities.region})=${normalize(filters.region)})`,
      );
    for (const key of ['country', 'propertyType', 'listingType'] as const)
      if (filters[key])
        conditions.push(sql`lower(btrim(${properties[key]})) = ${normalize(filters[key]!)}`);
    if (filters.minBedrooms !== undefined)
      conditions.push(gte(properties.bedrooms, filters.minBedrooms));
    if (filters.maxBedrooms !== undefined)
      conditions.push(lte(properties.bedrooms, filters.maxBedrooms));
    if (filters.minBathrooms !== undefined)
      conditions.push(gte(properties.bathrooms, filters.minBathrooms));
    if (filters.maxBathrooms !== undefined)
      conditions.push(lte(properties.bathrooms, filters.maxBathrooms));
    if (filters.company)
      conditions.push(sql`lower(btrim(${users.company})) = ${normalize(filters.company)}`);
    if (filters.minArea || filters.maxArea) {
      const factors = { sqft: '0.09290304', sqm: '1', acre: '4046.8564224', hectare: '10000' };
      if (!filters.areaUnit || !filters.areaBasis) throw new ApiException('VALIDATION_FAILED');
      const factor = factors[filters.areaUnit];
      conditions.push(sql`exists (select 1 from jsonb_array_elements(coalesce(${properties.specifications}->'areas','[]'::jsonb)) a
        where a->>'basis'=${filters.areaBasis}
        and (a->>'amount')::numeric * (case a->>'unit' when 'sqft' then 0.09290304 when 'sqm' then 1 when 'acre' then 4046.8564224 when 'hectare' then 10000 end)
        between ${filters.minArea ?? '0'}::numeric * ${factor}::numeric and ${filters.maxArea ?? '9999999999999999'}::numeric * ${factor}::numeric)`);
    }
    for (const name of filters.required) conditions.push(hasFeature(name));
    for (const name of filters.excluded) conditions.push(sql`not (${hasFeature(name)})`);
    if (excludeIds.length) conditions.push(notInArray(properties.id, excludeIds));
    let priceOrder: SQL | undefined;
    if (filters.minPriceInr || filters.maxPriceInr || filters.sort?.startsWith('price_')) {
      const { ratesToInr } = await this.propertiesService.exchangeRateSummary();
      const budgetRate = ratesToInr[filters.budgetCurrency ?? 'INR'];
      if (!budgetRate) throw new Error('chat_fx_unavailable');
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
      if (missing) throw new Error('chat_fx_unavailable');
      const amount = sql`(case when ${properties.priceMode} = 'range' then ${properties.priceMinimum} else ${properties.priceAmount} end) * (${rate})`;
      conditions.push(sql`${properties.priceMode} in ('fixed','starting','range')`);
      if (filters.minPriceInr)
        conditions.push(sql`${amount} >= ${filters.minPriceInr}::numeric * ${budgetRate}::numeric`);
      if (filters.maxPriceInr)
        conditions.push(sql`${amount} <= ${filters.maxPriceInr}::numeric * ${budgetRate}::numeric`);
      if (filters.sort === 'price_asc') priceOrder = sql`${amount} asc`;
      if (filters.sort === 'price_desc') priceOrder = sql`${amount} desc`;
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
      .orderBy(
        priceOrder ??
          (filters.sort === 'newest'
            ? sql`${properties.createdAt} desc`
            : sql`(${preference}) desc`),
        sql`${properties.createdAt} desc`,
        asc(properties.id),
      )
      .limit(8);
    return this.details(ids.map((v) => v.id));
  }
  async conversionNote(filters: ChatFilters, items: PropertyDetail[]) {
    if (!(filters.minPriceInr || filters.maxPriceInr || filters.sort?.startsWith('price_')))
      return '';
    const currency = filters.budgetCurrency ?? 'INR';
    if (!items.some((item) => item.price && item.price.currency !== currency)) return '';
    const rates = await this.propertiesService.exchangeRateSummary();
    return `\nCross-currency matching uses the available exchange-rate snapshot${rates.updatedAt ? ` updated ${rates.updatedAt}` : ''}. Displayed amounts retain each listing’s original currency; taxes and fees are not assumed included.`;
  }
  async details(ids: string[]): Promise<PropertyDetail[]> {
    const output = await Promise.all(
      [...new Set(ids)].slice(0, 8).map(async (id) => {
        try {
          return PropertyDetailSchema.parse(await this.propertiesService.propertyDetail(id));
        } catch (error) {
          if (!(error instanceof ApiException) || error.code !== 'NOT_FOUND') throw error;
          return null;
        }
      }),
    );
    return output.filter((item): item is PropertyDetail => item !== null);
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
