import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { canonicalCountry, normalizeLocationName } from '@luxora/contracts';
import { DatabaseService, type DatabaseTransaction } from '../db/database.service.js';
import { locationCities, locationAliases, properties } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';

@Injectable()
export class LocationsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  countryCondition(country: string) {
    const value = canonicalCountry(country);
    return sql`(${locationCities.countryCode} = ${value.code ?? country.toUpperCase()}
      or lower(${locationCities.country}) = ${value.label.toLowerCase()})`;
  }

  async suggestions(query: string, country?: string) {
    const key = normalizeLocationName(query);
    const escaped = key.replace(/[\\%_]/g, '\\$&');
    const result = await this.database.db.execute(sql`
      select c.id, c.name, c.region, c.country, c.country_code as "countryCode"
      from location_cities c
      where exists(select 1 from location_aliases a where a.city_id=c.id
        and a.normalized_name like ${escaped + '%'} escape '\\')
        ${country ? sql`and c.id in (select ${locationCities.id} from ${locationCities} where ${this.countryCondition(country)})` : sql``}
      order by exists(select 1 from location_aliases a where a.city_id=c.id and a.normalized_name=${key}) desc,
        c.population desc, c.name, c.id
      limit 12
    `);
    return result.rows;
  }

  async countrySuggestions(query: string) {
    const key = normalizeLocationName(query);
    const escaped = key.replace(/[\\%_]/g, '\\$&');
    const result = await this.database.db.execute(sql`
      select min(country) as name, country_code as "countryCode"
      from location_cities
      where lower(country) like ${escaped + '%'} escape '\\'
        or lower(country_code) = ${key}
      group by country_code
      order by case when lower(min(country)) = ${key} or lower(country_code) = ${key} then 0 else 1 end,
        min(country)
      limit 8
    `);
    return result.rows;
  }

  async exact(
    name: string,
    country?: string,
    tx = this.database.db as DatabaseTransaction | typeof this.database.db,
  ) {
    return tx
      .select({
        id: locationCities.id,
        name: locationCities.name,
        region: locationCities.region,
        country: locationCities.country,
        countryCode: locationCities.countryCode,
      })
      .from(locationCities)
      .innerJoin(locationAliases, eq(locationAliases.cityId, locationCities.id))
      .where(
        and(
          eq(locationAliases.normalizedName, normalizeLocationName(name)),
          country ? this.countryCondition(country) : undefined,
        ),
      )
      .limit(20);
  }

  async canonicalInput<T extends { city: string; country: string; cityId?: string }>(
    input: T,
    tx: DatabaseTransaction,
  ) {
    const candidates = input.cityId
      ? await tx.select().from(locationCities).where(eq(locationCities.id, input.cityId)).limit(1)
      : await this.exact(input.city, input.country, tx);
    if (candidates.length !== 1)
      throw new ApiException('VALIDATION_FAILED', {
        city: ['Select a city, region and country from the location suggestions.'],
      });
    const city = candidates[0]!;
    if (input.cityId) {
      const [alias] = await tx
        .select({ id: locationCities.id })
        .from(locationCities)
        .innerJoin(locationAliases, eq(locationAliases.cityId, locationCities.id))
        .where(
          and(
            eq(locationCities.id, city.id),
            eq(locationAliases.normalizedName, normalizeLocationName(input.city)),
            this.countryCondition(input.country),
          ),
        )
        .limit(1);
      if (!alias)
        throw new ApiException('VALIDATION_FAILED', {
          city: ['The selected city does not match this address. Select it again.'],
        });
    }
    return { ...input, cityId: city.id, city: city.name, country: city.country };
  }

  condition(name: string, country?: string, id?: string) {
    const key = normalizeLocationName(name);
    const target = and(
      id
        ? eq(locationCities.id, id)
        : sql`exists(select 1 from location_aliases q where q.city_id=${locationCities.id} and q.normalized_name=${key})`,
      country ? this.countryCondition(country) : undefined,
    );
    // Legacy rows stay searchable only when their recorded alias identifies one city in that country.
    // This is a search compatibility rule; it does not certify or overwrite their coordinates.
    return sql`(${properties.cityId} in (select ${locationCities.id} from ${locationCities} where ${target})
      or (${properties.cityId} is null and exists(
        select 1 from ${locationCities} inner join location_aliases a on a.city_id=${locationCities.id}
        where ${target} and a.normalized_name=lower(regexp_replace(btrim(${properties.city}), '\\s+', ' ', 'g'))
          and lower(btrim(${properties.country})) in (lower(${locationCities.country}), lower(${locationCities.countryCode}))
          and not exists(select 1 from location_cities other inner join location_aliases other_alias on other_alias.city_id=other.id
            where other.country_code=${locationCities.countryCode} and other.id<>${locationCities.id} and other_alias.normalized_name=a.normalized_name)
      ))
      or (${properties.cityId} is null and ${!id} and lower(btrim(${properties.city}))=lower(btrim(${name}))
        and not exists(select 1 from ${locationCities} where ${target})))`;
  }

  async aliasesFor(ids: string[]) {
    if (!ids.length) return [];
    return this.database.db
      .execute(
        sql`
      select city_id as "cityId", array_agg(normalized_name order by normalized_name) as aliases
      from location_aliases where city_id in (${sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`,`,
      )})
      group by city_id
    `,
      )
      .then((result) => result.rows as { cityId: string; aliases: string[] }[]);
  }
}
