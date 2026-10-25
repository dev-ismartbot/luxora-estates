import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  integer,
  text,
  numeric,
  index,
  unique,
  check,
  foreignKey,
} from 'drizzle-orm/pg-core';

export const locationCities = pgTable(
  'location_cities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    geonamesId: integer('geonames_id').notNull().unique('location_cities_geonames_id_key'),
    name: text('name').notNull(),
    region: text('region').notNull(),
    regionCode: text('region_code').notNull(),
    country: text('country').notNull(),
    countryCode: text('country_code').notNull(),
    latitude: numeric('latitude', { precision: 9, scale: 6 }).notNull(),
    longitude: numeric('longitude', { precision: 9, scale: 6 }).notNull(),
    population: integer('population').notNull().default(0),
  },
  (table) => [
    index('location_cities_country_idx').on(table.countryCode),
    check('location_cities_country_code_check', sql`${table.countryCode} ~ '^[A-Z]{2}$'`),
  ],
).enableRLS();

export const locationAliases = pgTable(
  'location_aliases',
  {
    cityId: uuid('city_id').notNull(),
    normalizedName: text('normalized_name').notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.cityId],
      foreignColumns: [locationCities.id],
      name: 'location_aliases_city_id_fkey',
    }),
    unique('location_aliases_city_name_unique').on(table.cityId, table.normalizedName),
    index('location_aliases_name_idx').on(table.normalizedName.op('text_pattern_ops')),
  ],
).enableRLS();
