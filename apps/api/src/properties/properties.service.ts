import { canonicalCountry, canonicalPropertyType, canonicalFeatures } from '@luxora/contracts';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import {
  PropertyInputSchema,
  convertCurrencyAmount,
  type AdminDashboard,
  type Currency,
  type PropertyInput,
  type PropertySearchQuery,
  BuilderViewingRequestsPageSchema,
  BuilderViewingRequestStatusResultSchema,
} from '@luxora/contracts';
import {
  DatabaseService,
  type Database,
  type DatabaseTransaction,
} from '../db/database.service.js';
import {
  properties,
  propertyDeletionRequests,
  propertyEditRequests,
  propertyMedia,
  mediaAssets,
  users,
  listingRevisions,
  listingStatusEvents,
  auditEvents,
  enquiries,
  appointments,
} from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { ExchangeRatesService } from './exchange-rates.service.js';
import { SubscriptionService } from '../subscription/subscription.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { LocationsService } from '../locations/locations.service.js';

type PropertyRow = typeof properties.$inferSelect;
type PublicPrice =
  | { mode: 'fixed' | 'starting'; currency: Currency; amount: string }
  | { mode: 'range'; currency: Currency; minimum: string; maximum: string }
  | { mode: 'contact'; currency: Currency };

function moneyCents(value: string): bigint {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function formatCents(value: bigint): string {
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}

function propertyValues(input: PropertyInput, status: string) {
  const common = {
    publicationExpiresAt: input.publicationExpiresAt ? new Date(input.publicationExpiresAt) : null,
    title: input.title,
    description: input.description,
    propertyType: canonicalPropertyType(input.propertyType),
    listingType: 'sale',
    status,
    street: input.street,
    city: input.city,
    cityId: input.cityId ?? null,
    country: canonicalCountry(input.country).label,
    zip: input.zip,
    latitude: input.latitude === undefined ? null : String(input.latitude),
    longitude: input.longitude === undefined ? null : String(input.longitude),
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    features: canonicalFeatures(input.features),
    organizationId: input.organizationId ?? null,
    assetId: input.assetId ?? null,
    developmentId: input.developmentId ?? null,
    specifications: {
      ...(input.specifications ?? { areas: [], addressVisibility: 'exact' as const }),
      verificationStatus: 'unverified' as const,
      verifiedAt: undefined,
    },
  };
  const price = input.price;
  return price.mode === 'fixed' || price.mode === 'starting'
    ? {
        ...common,
        priceMode: price.mode,
        priceCurrency: price.currency,
        priceAmount: price.amount,
        priceMinimum: null,
        priceMaximum: null,
        legacyPriceText: null,
      }
    : price.mode === 'range'
      ? {
          ...common,
          priceMode: price.mode,
          priceCurrency: price.currency,
          priceAmount: null,
          priceMinimum: price.minimum,
          priceMaximum: price.maximum,
          legacyPriceText: null,
        }
      : {
          ...common,
          priceMode: price.mode,
          priceCurrency: price.currency,
          priceAmount: null,
          priceMinimum: null,
          priceMaximum: null,
          legacyPriceText: null,
        };
}

function fromRow(
  row: PropertyRow,
  media: Array<typeof propertyMedia.$inferSelect>,
  edit?: typeof propertyEditRequests.$inferSelect,
  deletion?: typeof propertyDeletionRequests.$inferSelect,
) {
  const price =
    row.priceMode === 'fixed' || row.priceMode === 'starting'
      ? { mode: row.priceMode, currency: row.priceCurrency, amount: row.priceAmount }
      : row.priceMode === 'range'
        ? {
            mode: 'range',
            currency: row.priceCurrency,
            minimum: row.priceMinimum,
            maximum: row.priceMaximum,
          }
        : row.priceMode === 'contact'
          ? { mode: 'contact', currency: row.priceCurrency }
          : null;
  return {
    id: row.id,
    publicationExpiresAt: row.publicationExpiresAt?.toISOString() ?? null,
    ownerId: row.ownerId,
    title: row.title,
    description: row.description,
    propertyType: row.propertyType,
    listingType: row.listingType,
    status: row.status,
    organizationId: row.organizationId,
    assetId: row.assetId,
    developmentId: row.developmentId,
    specifications: row.specifications,
    street: row.street,
    city: row.city,
    cityId: row.cityId,
    country: row.country,
    zip: row.zip,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    features: row.features ?? [],
    price,
    legacyPriceText: row.legacyPriceText,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt?.toISOString() ?? null,
    media: media.map((item) => ({
      id: item.id,
      url: item.url.startsWith('http')
        ? item.url
        : `/api/v1/media/${item.id}/content.${item.url.split('.').at(-1)}`,
      kind: item.kind,
      displayOrder: item.displayOrder,
      altText: item.altText,
      caption: item.caption,
      category: item.category,
    })),
    pendingEdit: edit?.status === 'pending',
    pendingEditRequestId: edit?.id ?? null,
    pendingDeletion: deletion?.status === 'pending',
    pendingDeletionRequestId: deletion?.id ?? null,
    deletionReason: deletion?.reason ?? null,
  };
}

@Injectable()
export class PropertiesService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(ExchangeRatesService) private readonly exchangeRates: ExchangeRatesService,
    @Inject(SubscriptionService) private readonly subscriptions: SubscriptionService,
    @Inject(InventoryService) private readonly inventory: InventoryService,
    @Inject(LocationsService) readonly locations: LocationsService,
  ) {}

  private publicBuilder(
    user: typeof users.$inferSelect,
    photo?: typeof propertyMedia.$inferSelect,
  ) {
    return {
      id: user.id,
      name: user.name,
      photoUrl:
        photo?.ownerId === user.id && photo.uploadStatus === 'uploaded'
          ? photo.url.startsWith('http')
            ? photo.url
            : `/api/v1/media/${photo.id}/content.${photo.url.split('.').at(-1)}`
          : null,
      bio: user.bio,
      phone: user.phone,
      company: user.company,
      specializations: Array.isArray(user.specializations)
        ? user.specializations.filter((item): item is string => typeof item === 'string')
        : [],
      createdAt: user.createdAt.toISOString(),
    };
  }

  private displayPrice(row: PropertyRow): PublicPrice | null {
    if (
      !row.priceMode ||
      !row.priceCurrency ||
      !['INR', 'USD', 'EUR', 'GBP', 'AED'].includes(row.priceCurrency)
    )
      return null;
    if ((row.priceMode === 'fixed' || row.priceMode === 'starting') && row.priceAmount)
      return {
        mode: row.priceMode as 'fixed' | 'starting',
        currency: row.priceCurrency as Currency,
        amount: row.priceAmount,
      };
    if (row.priceMode === 'range' && row.priceMinimum && row.priceMaximum)
      return {
        mode: 'range' as const,
        currency: row.priceCurrency as Currency,
        minimum: row.priceMinimum,
        maximum: row.priceMaximum,
      };
    if (row.priceMode === 'contact')
      return { mode: 'contact', currency: row.priceCurrency as Currency };
    return null;
  }

  private mediaUrl(row: typeof propertyMedia.$inferSelect) {
    return row.url.startsWith('http')
      ? row.url
      : `/api/v1/media/${row.id}/content.${row.url.split('.').at(-1)}`;
  }

  private async publicConditions(query: PropertySearchQuery, requireRates = false) {
    const conditions = [
      eq(properties.status, 'available'),
      sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
      isNull(properties.deletedAt),
      eq(users.role, 'builder'),
      isNull(users.deletedAt),
    ];
    if (query.country)
      conditions.push(
        sql`lower(btrim(${properties.country})) = lower(btrim(${canonicalCountry(query.country).label}))`,
      );
    if (query.q) {
      const term = `%${query.q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push(
        sql`(lower(${properties.title}) like ${term} escape '\\' or lower(${properties.city}) like ${term} escape '\\' or lower(${properties.country}) like ${term} escape '\\')`,
      );
    }
    if (query.cityId || query.city)
      conditions.push(this.locations.condition(query.city ?? '', query.country, query.cityId));
    if (query.propertyType)
      conditions.push(
        sql`lower(btrim(${properties.propertyType})) = lower(btrim(${canonicalPropertyType(query.propertyType)}))`,
      );
    if (query.minBedrooms !== undefined)
      conditions.push(gte(properties.bedrooms, query.minBedrooms));
    if (query.minBathrooms !== undefined)
      conditions.push(gte(properties.bathrooms, query.minBathrooms));
    if (query.builderId) conditions.push(eq(properties.ownerId, query.builderId));
    if (query.furnishing)
      conditions.push(sql`${properties.specifications}->>'furnishing'=${query.furnishing}`);
    if (query.constructionStatus)
      conditions.push(
        sql`${properties.specifications}->>'constructionStatus'=${query.constructionStatus}`,
      );
    for (const feature of (query.features ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean))
      conditions.push(
        sql`exists(select 1 from jsonb_array_elements_text(coalesce(${properties.features},'[]'::jsonb)) f where lower(btrim(f))=lower(${feature}))`,
      );
    if (query.minAreaSqm)
      conditions.push(
        sql`exists(select 1 from jsonb_array_elements(coalesce(${properties.specifications}->'areas','[]'::jsonb)) a where (a->>'amount')::numeric * case a->>'unit' when 'sqft' then 0.09290304 when 'acre' then 4046.8564224 when 'hectare' then 10000 else 1 end >= ${query.minAreaSqm} and (${query.areaBasis ?? null}::text is null or a->>'basis'=${query.areaBasis ?? null}))`,
      );
    if (query.latitude !== undefined && query.longitude !== undefined) {
      const lat = query.latitude,
        lon = query.longitude,
        radius = query.radiusKm ?? 250;
      const latDelta = radius / 110.574;
      conditions.push(
        sql`${properties.latitude} between ${Math.max(-90, lat - latDelta)}::numeric and ${Math.min(90, lat + latDelta)}::numeric`,
      );
      const lonDelta =
        radius /
        (111.32 *
          Math.max(0.000001, Math.cos((Math.min(90, Math.abs(lat) + latDelta) * Math.PI) / 180)));
      if (lonDelta < 180) {
        const left = lon - lonDelta,
          right = lon + lonDelta;
        if (left < -180)
          conditions.push(
            sql`(${properties.longitude}>=${left + 360}::numeric or ${properties.longitude}<=${right}::numeric)`,
          );
        else if (right > 180)
          conditions.push(
            sql`(${properties.longitude}>=${left}::numeric or ${properties.longitude}<=${right - 360}::numeric)`,
          );
        else
          conditions.push(
            sql`${properties.longitude} between ${left}::numeric and ${right}::numeric`,
          );
      }
      conditions.push(
        sql`${properties.latitude} is not null and ${properties.longitude} is not null and 6371*acos(least(1.0,greatest(-1.0,cos(radians(${query.latitude}::double precision))*cos(radians(${properties.latitude}::double precision))*cos(radians(${properties.longitude}::double precision)-radians(${query.longitude}::double precision))+sin(radians(${query.latitude}::double precision))*sin(radians(${properties.latitude}::double precision)))))<=${query.radiusKm ?? 250}`,
      );
    }
    const rates = await this.exchangeRates.getRates();
    const price = sql`round((case when ${properties.priceMode} in ('fixed','starting') then ${properties.priceAmount} when ${properties.priceMode}='range' then ${properties.priceMinimum} else null end)*(${JSON.stringify(rates.ratesToInr)}::jsonb->>${properties.priceCurrency})::numeric,2)`;
    if (
      requireRates ||
      query.maxPriceInr !== undefined ||
      query.minPriceInr !== undefined ||
      query.sort === 'price_asc' ||
      query.sort === 'price_desc'
    ) {
      const [missing] = await this.database.db
        .select({ id: properties.id })
        .from(properties)
        .innerJoin(users, eq(users.id, properties.ownerId))
        .where(
          and(
            ...conditions,
            sql`${properties.priceMode}<>'contact' and (${JSON.stringify(rates.ratesToInr)}::jsonb->>${properties.priceCurrency}) is null`,
          ),
        )
        .limit(1);
      if (missing) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    }
    if (query.maxPriceInr !== undefined)
      conditions.push(sql`${price}<=${query.maxPriceInr}::numeric`);
    if (query.minPriceInr !== undefined)
      conditions.push(sql`${price}>=${query.minPriceInr}::numeric`);
    return { where: and(...conditions), price };
  }

  private async publicRows(query: PropertySearchQuery) {
    const { where, price } = await this.publicConditions(query);
    return this.database.db
      .select({ property: properties, builder: users, photo: propertyMedia })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .leftJoin(
        propertyMedia,
        and(
          eq(users.photoMediaId, propertyMedia.id),
          eq(users.id, propertyMedia.ownerId),
          eq(propertyMedia.uploadStatus, 'uploaded'),
        ),
      )
      .where(where)
      .orderBy(
        query.sort === 'price_asc'
          ? sql`${price} asc nulls last`
          : query.sort === 'price_desc'
            ? sql`${price} desc nulls last`
            : desc(properties.createdAt),
        desc(properties.createdAt),
        asc(properties.id),
      )
      .limit(query.limit ?? 100)
      .offset(query.page && query.limit ? (query.page - 1) * query.limit : 0);
  }

  private async cards(
    rows: Array<{
      property: PropertyRow;
      builder: typeof users.$inferSelect;
      photo: typeof propertyMedia.$inferSelect | null;
    }>,
  ) {
    const ids = rows.map(({ property }) => property.id);
    const media = ids.length
      ? await this.database.db
          .select()
          .from(propertyMedia)
          .where(
            and(inArray(propertyMedia.propertyId, ids), eq(propertyMedia.uploadStatus, 'uploaded')),
          )
          .orderBy(
            asc(propertyMedia.displayOrder),
            asc(propertyMedia.createdAt),
            asc(propertyMedia.id),
          )
      : [];
    const byProperty = new Map<string, typeof media>();
    for (const item of media) {
      if (!item.propertyId) continue;
      const items = byProperty.get(item.propertyId) ?? [];
      items.push(item);
      byProperty.set(item.propertyId, items);
    }
    return rows.map(({ property, builder, photo }) => {
      const cover = byProperty.get(property.id)?.find((item) => item.kind === 'image');
      return {
        id: property.id,
        developmentId: property.developmentId,
        specifications: property.specifications,
        title: property.title,
        propertyType: property.propertyType,
        listingType: property.listingType,
        city: property.city,
        country: property.country,
        bedrooms: property.bedrooms,
        bathrooms: property.bathrooms,
        price: this.displayPrice(property),
        legacyPriceText: property.legacyPriceText,
        coverMedia: cover
          ? {
              id: cover.id,
              url: this.mediaUrl(cover),
              kind: cover.kind,
              displayOrder: cover.displayOrder,
              altText: cover.altText,
              caption: cover.caption,
              category: cover.category,
            }
          : null,
        builder: this.publicBuilder(builder, photo ?? undefined),
        createdAt: property.createdAt.toISOString(),
      };
    });
  }

  async exchangeRateSummary() {
    const rates = await this.exchangeRates.getRates();
    return { base: 'INR' as const, ratesToInr: rates.ratesToInr, updatedAt: rates.updatedAt };
  }

  async search(query: PropertySearchQuery) {
    const cards = await this.cards(await this.publicRows(query));
    if (query.page === undefined || query.limit === undefined) return cards;
    const { where } = await this.publicConditions(query);
    const [count] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(properties)
      .innerJoin(users, eq(users.id, properties.ownerId))
      .where(where);
    return {
      items: cards,
      pagination: { page: query.page, limit: query.limit, total: count?.total ?? 0 },
    };
  }

  async visibleProperties() {
    return this.search({});
  }

  async propertyDetail(id: string) {
    const [row] = await this.database.db
      .select({ property: properties, builder: users, photo: propertyMedia })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .leftJoin(
        propertyMedia,
        and(
          eq(users.photoMediaId, propertyMedia.id),
          eq(users.id, propertyMedia.ownerId),
          eq(propertyMedia.uploadStatus, 'uploaded'),
        ),
      )
      .where(
        and(
          eq(properties.id, id),
          eq(properties.status, 'available'),
          sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
          isNull(properties.deletedAt),
          eq(users.role, 'builder'),
          isNull(users.deletedAt),
        ),
      );
    if (!row) throw new ApiException('NOT_FOUND');
    const media = await this.database.db
      .select()
      .from(propertyMedia)
      .where(and(eq(propertyMedia.propertyId, id), eq(propertyMedia.uploadStatus, 'uploaded')))
      .orderBy(
        asc(propertyMedia.displayOrder),
        asc(propertyMedia.createdAt),
        asc(propertyMedia.id),
      );
    const property = row.property;
    return {
      id: property.id,
      developmentId: property.developmentId,
      assetId: property.assetId,
      organizationId: property.organizationId,
      specifications: property.specifications,
      title: property.title,
      publicationExpiresAt: property.publicationExpiresAt?.toISOString() ?? null,
      description: property.description,
      propertyType: property.propertyType,
      listingType: property.listingType,
      street:
        property.specifications.addressVisibility === 'approximate'
          ? 'Approximate location'
          : property.street,
      city: property.city,
      country: property.country,
      zip: property.zip,
      latitude:
        property.latitude === null
          ? null
          : property.specifications.addressVisibility === 'approximate'
            ? Math.round(Number(property.latitude) * 100) / 100
            : Number(property.latitude),
      longitude:
        property.longitude === null
          ? null
          : property.specifications.addressVisibility === 'approximate'
            ? Math.round(Number(property.longitude) * 100) / 100
            : Number(property.longitude),
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      features: property.features ?? [],
      price: this.displayPrice(property),
      legacyPriceText: property.legacyPriceText,
      media: media.map((item) => ({
        id: item.id,
        url: this.mediaUrl(item),
        kind: item.kind,
        displayOrder: item.displayOrder,
        altText: item.altText,
        caption: item.caption,
        category: item.category,
      })),
      builder: this.publicBuilder(row.builder, row.photo ?? undefined),
      createdAt: property.createdAt.toISOString(),
      updatedAt: property.updatedAt.toISOString(),
    };
  }

  async builderProperties(builderId: string, page: { page?: number; limit?: number } = {}) {
    const [builder] = await this.database.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, builderId), eq(users.role, 'builder'), isNull(users.deletedAt)));
    if (!builder) throw new ApiException('NOT_FOUND');
    const rows = await this.publicRows({ builderId, ...page });
    const items = await this.cards(rows);
    if (!page.page || !page.limit) return items;
    const { where } = await this.publicConditions({ builderId });
    const [count] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(properties)
      .innerJoin(users, eq(users.id, properties.ownerId))
      .where(where);
    return { items, pagination: { page: page.page, limit: page.limit, total: count?.total ?? 0 } };
  }

  async searchOptions(country?: string) {
    const conditions = [
      eq(properties.status, 'available'),
      sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
      isNull(properties.deletedAt),
      isNull(users.deletedAt),
    ];
    if (country)
      conditions.push(
        sql`lower(btrim(${properties.country})) = lower(btrim(${canonicalCountry(country).label}))`,
      );
    const rows = await this.database.db
      .selectDistinct({ city: properties.city, country: properties.country })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(and(...conditions))
      .orderBy(asc(properties.city));
    const names = await Promise.all(
      rows.map(async (row) => {
        const matches = await this.locations.exact(row.city, row.country);
        return matches.length === 1 ? matches[0]!.name : row.city;
      }),
    );
    return [...new Set(names)].sort((a, b) => a.localeCompare(b));
  }

  async countries() {
    const rows = await this.database.db
      .selectDistinct({ country: properties.country })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(
        and(
          eq(properties.status, 'available'),
          sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
          isNull(properties.deletedAt),
          isNull(users.deletedAt),
        ),
      )
      .orderBy(asc(properties.country));
    return rows.map((row) => row.country);
  }

  async discoveryStats() {
    const [listings] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(
        and(
          eq(properties.status, 'available'),
          sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
          isNull(properties.deletedAt),
          isNull(users.deletedAt),
        ),
      );
    const [builders] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.role, 'builder'), isNull(users.deletedAt)));
    const countries = await this.countries();
    const cities = await this.searchOptions();
    return {
      availableListings: Number(listings?.total ?? 0),
      builderAccounts: Number(builders?.total ?? 0),
      countries: countries.length,
      cities: cities.length,
    };
  }

  async adminDashboard(): Promise<AdminDashboard> {
    const [userCounts] = await this.database.db
      .select({
        total: sql<number>`count(*)::int`,
        builders: sql<number>`count(*) filter (where ${users.role} = 'builder')::int`,
      })
      .from(users)
      .where(isNull(users.deletedAt));
    const [listingCounts] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(
        and(
          eq(properties.status, 'available'),
          sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
          isNull(properties.deletedAt),
          isNull(users.deletedAt),
        ),
      );
    const recentRegistrations = await this.database.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(isNull(users.deletedAt))
      .orderBy(desc(users.createdAt), desc(users.id))
      .limit(6);
    const fixedListings = await this.database.db
      .select({ amount: properties.priceAmount, currency: properties.priceCurrency })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(
        and(
          eq(properties.status, 'available'),
          sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
          eq(properties.priceMode, 'fixed'),
          isNull(properties.deletedAt),
          isNull(users.deletedAt),
        ),
      );

    const rates = fixedListings.length
      ? await this.exchangeRates.getRates().catch(() => null)
      : null;
    let convertedCents = 0n;
    let unconvertedListingCount = 0;
    for (const listing of fixedListings) {
      const currency = listing.currency as Currency;
      const converted =
        listing.amount && rates && ['INR', 'USD', 'EUR', 'GBP', 'AED'].includes(currency)
          ? convertCurrencyAmount(listing.amount, currency, 'INR', rates.ratesToInr)
          : null;
      if (converted === null) unconvertedListingCount += 1;
      else convertedCents += moneyCents(converted);
    }

    return {
      totalUsers: Number(userCounts?.total ?? 0),
      totalBuilders: Number(userCounts?.builders ?? 0),
      activeListings: Number(listingCounts?.total ?? 0),
      fixedPricePortfolio: {
        currency: 'INR',
        amount: unconvertedListingCount === 0 ? formatCents(convertedCents) : null,
        listingCount: fixedListings.length,
        unconvertedListingCount,
        rateUpdatedAt: rates?.updatedAt ?? null,
      },
      recentRegistrations: recentRegistrations.map((user) => ({
        ...user,
        role: user.role as AdminDashboard['recentRegistrations'][number]['role'],
        createdAt: user.createdAt.toISOString(),
      })),
    };
  }

  async maximumPrice(country?: string, city?: string, propertyType?: string, cityId?: string) {
    const query: PropertySearchQuery = {};
    if (country !== undefined) query.country = country;
    if (city !== undefined) query.city = city;
    if (cityId !== undefined) query.cityId = cityId;
    if (propertyType !== undefined) query.propertyType = propertyType;
    const { where, price } = await this.publicConditions(query, true);
    const [maximum] = await this.database.db
      .select({ value: sql<string | null>`max(${price})::text` })
      .from(properties)
      .innerJoin(users, eq(users.id, properties.ownerId))
      .where(where);
    return { maxPriceInr: maximum?.value ?? null };
  }

  private async allowance(tx: DatabaseTransaction, userId: string): Promise<number> {
    return (await this.subscriptions.effectiveAllowance(tx, userId)).limit;
  }

  private async record(
    tx: DatabaseTransaction,
    actorId: string,
    row: PropertyRow,
    action: string,
    fromStatus: string | null,
    reason?: string,
  ) {
    await tx.insert(listingRevisions).values({
      id: randomUUID(),
      propertyId: row.id,
      actorId,
      action,
      reason: reason ?? null,
      snapshot: JSON.parse(JSON.stringify(row)),
    });
    if (fromStatus !== row.status)
      await tx.insert(listingStatusEvents).values({
        id: randomUUID(),
        propertyId: row.id,
        actorId,
        fromStatus,
        toStatus: row.status,
        reason: reason ?? null,
      });
    await tx.insert(auditEvents).values({
      id: randomUUID(),
      actorId,
      organizationId: row.organizationId,
      action,
      resourceType: 'listing',
      resourceId: row.id,
      details: { fromStatus, toStatus: row.status, reason: reason ?? null },
    });
  }
  async history(actorId: string, id: string, admin = false) {
    const [row] = await this.database.db
      .select()
      .from(properties)
      .where(eq(properties.id, id))
      .limit(1);
    if (!row || (!admin && row.ownerId !== actorId)) throw new ApiException('NOT_FOUND');
    return this.database.db
      .select()
      .from(listingRevisions)
      .where(eq(listingRevisions.propertyId, id))
      .orderBy(desc(listingRevisions.createdAt))
      .limit(100);
  }
  async lifecycle(
    actorId: string,
    id: string,
    input: { status: string; reason: string; expectedUpdatedAt: string },
    admin = false,
  ) {
    return this.database.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(properties)
        .where(and(eq(properties.id, id), isNull(properties.deletedAt)))
        .for('update');
      if (!row || (!admin && row.ownerId !== actorId)) throw new ApiException('NOT_FOUND');
      if (
        row.updatedAt.toISOString() !== input.expectedUpdatedAt ||
        ['pending', 'rejected', 'deletion_pending'].includes(row.status)
      )
        throw new ApiException('CONFLICT');
      const [pendingEdit] = await tx
        .select({ id: propertyEditRequests.id })
        .from(propertyEditRequests)
        .where(
          and(eq(propertyEditRequests.propertyId, id), eq(propertyEditRequests.status, 'pending')),
        )
        .limit(1);
      if (pendingEdit) throw new ApiException('CONFLICT');
      const allowed: Record<string, string[]> = {
        available: ['under_offer', 'sold', 'withdrawn', 'expired'],
        under_offer: ['available', 'sold', 'withdrawn'],
        withdrawn: ['available'],
        expired: ['available'],
        sold: [],
      };
      if (!allowed[row.status]?.includes(input.status)) throw new ApiException('CONFLICT');
      const target =
        !admin && ['withdrawn', 'expired'].includes(row.status) && input.status === 'available'
          ? 'pending'
          : input.status;
      const [updated] = await tx
        .update(properties)
        .set({ status: target, updatedAt: new Date() })
        .where(eq(properties.id, id))
        .returning();
      await this.record(tx, actorId, updated!, 'listing.lifecycle', row.status, input.reason);
      return this.owned(updated!, tx);
    });
  }

  private async validateMedia(
    tx: DatabaseTransaction,
    ownerId: string,
    mediaIds: string[],
    propertyId?: string,
  ) {
    const [unconfirmed] = await tx
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(
        and(
          inArray(mediaAssets.id, mediaIds),
          eq(mediaAssets.ownerId, ownerId),
          eq(mediaAssets.rightsConfirmed, false),
        ),
      )
      .limit(1);
    if (unconfirmed)
      throw new ApiException('VALIDATION_FAILED', {
        mediaIds: ['Confirm publication rights for every uploaded file.'],
      });
    const rows = await tx
      .select()
      .from(propertyMedia)
      .where(
        and(
          eq(propertyMedia.ownerId, ownerId),
          eq(propertyMedia.uploadStatus, 'uploaded'),
          inArray(propertyMedia.id, mediaIds),
          propertyId
            ? sql`(${propertyMedia.propertyId} is null or ${propertyMedia.propertyId} = ${propertyId})`
            : isNull(propertyMedia.propertyId),
        ),
      );
    if (rows.length !== mediaIds.length || !rows.some((media) => media.kind === 'image'))
      throw new ApiException('VALIDATION_FAILED');
    return rows;
  }

  private async ownedRow(
    tx: Database | DatabaseTransaction,
    ownerId: string,
    id: string,
    lock = false,
  ): Promise<PropertyRow> {
    const query = tx
      .select()
      .from(properties)
      .where(
        and(eq(properties.id, id), eq(properties.ownerId, ownerId), isNull(properties.deletedAt)),
      )
      .limit(1);
    const [row] = lock ? await query.for('update') : await query;
    if (!row) throw new ApiException('NOT_FOUND');
    return row;
  }

  private async owned(row: PropertyRow, tx: Database | DatabaseTransaction = this.database.db) {
    const media = await tx
      .select()
      .from(propertyMedia)
      .where(eq(propertyMedia.propertyId, row.id))
      .orderBy(propertyMedia.displayOrder, propertyMedia.createdAt);
    const [edit] = await tx
      .select()
      .from(propertyEditRequests)
      .where(
        and(
          eq(propertyEditRequests.propertyId, row.id),
          eq(propertyEditRequests.status, 'pending'),
        ),
      )
      .limit(1);
    const [deletion] = await tx
      .select()
      .from(propertyDeletionRequests)
      .where(
        and(
          eq(propertyDeletionRequests.propertyId, row.id),
          eq(propertyDeletionRequests.status, 'pending'),
        ),
      )
      .limit(1);
    return fromRow(row, media, edit, deletion);
  }

  private async ownedBatch(rows: PropertyRow[]) {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const [media, edits, deletions] = await Promise.all([
      this.database.db
        .select()
        .from(propertyMedia)
        .where(inArray(propertyMedia.propertyId, ids))
        .orderBy(propertyMedia.displayOrder, propertyMedia.createdAt),
      this.database.db
        .select()
        .from(propertyEditRequests)
        .where(
          and(
            inArray(propertyEditRequests.propertyId, ids),
            eq(propertyEditRequests.status, 'pending'),
          ),
        ),
      this.database.db
        .select()
        .from(propertyDeletionRequests)
        .where(
          and(
            inArray(propertyDeletionRequests.propertyId, ids),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        ),
    ]);
    return rows.map((row) =>
      fromRow(
        row,
        media.filter((item) => item.propertyId === row.id),
        edits.find((item) => item.propertyId === row.id),
        deletions.find((item) => item.propertyId === row.id),
      ),
    );
  }
  async create(ownerId: string, input: PropertyInput) {
    const id = randomUUID();
    const row = await this.database.transaction(async (tx) => {
      input = await this.locations.canonicalInput(input, tx);
      await this.inventory.validateListing(ownerId, input, tx);
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ownerId}, 0))`);
      const allowance = await this.allowance(tx, ownerId);
      const [usage] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(properties)
        .where(and(eq(properties.ownerId, ownerId), isNull(properties.deletedAt)));
      if (Number(usage?.count ?? 0) >= allowance) throw new ApiException('CONFLICT');
      const media = await this.validateMedia(tx, ownerId, input.mediaIds);
      const [created] = await tx
        .insert(properties)
        .values({ id, ownerId, ...propertyValues(input, 'pending') })
        .returning();
      if (!created) throw new ApiException('INTERNAL_ERROR');
      await this.record(tx, ownerId, created, 'listing.submitted', null);
      for (const [index, item] of media.entries()) {
        const [attached] = await tx
          .update(propertyMedia)
          .set({ propertyId: id, displayOrder: index })
          .where(
            and(
              eq(propertyMedia.id, item.id),
              isNull(propertyMedia.propertyId),
              eq(propertyMedia.ownerId, ownerId),
            ),
          )
          .returning({ id: propertyMedia.id });
        if (!attached) throw new ApiException('CONFLICT');
      }
      return created;
    });
    return this.owned(row);
  }

  async mine(ownerId: string) {
    const rows = await this.database.db
      .select()
      .from(properties)
      .where(and(eq(properties.ownerId, ownerId), isNull(properties.deletedAt)))
      .orderBy(desc(properties.createdAt))
      .limit(200);
    return this.ownedBatch(rows);
  }

  async viewingRequests(ownerId: string, query: { page: number; limit: number; status?: string }) {
    const offset = (query.page - 1) * query.limit;
    const result = await this.database.db.execute(sql`
      with all_requests as (
        select e.id, 'enquiry'::text as source, e.status, e.status_updated_at as "statusUpdatedAt",
          e.property_id as "propertyId", p.title as "propertyTitle",
          p.city, p.country, 'viewing'::text as type,
          e.preferred_date::text as "preferredDate", null::text as "preferredTime",
          e.name as "requesterName", e.phone as "requesterPhone", e.email as "requesterEmail",
          e.message, e.created_at as "createdAt"
        from enquiries e inner join properties p on p.id = e.property_id
        where p.owner_id = ${ownerId} and p.deleted_at is null
        union all
        select a.id, 'appointment'::text as source, a.status, a.status_updated_at as "statusUpdatedAt",
          a.property_id as "propertyId", p.title as "propertyTitle",
          p.city, p.country, coalesce(a.visit_type, 'site_visit') as type,
          a.date::text as "preferredDate", a.time::text as "preferredTime",
          a.name as "requesterName", a.phone as "requesterPhone", a.email as "requesterEmail",
          a.notes as message, a.created_at as "createdAt"
        from appointments a inner join properties p on p.id = a.property_id
        where p.owner_id = ${ownerId} and p.deleted_at is null
      )
      , filtered_requests as (
        select * from all_requests where ${query.status ? sql`status = ${query.status}` : sql`true`}
      ), status_counts as (
        select count(*) filter (where status = 'to_contact')::int as to_contact,
          count(*) filter (where status = 'contacted')::int as contacted,
          count(*) filter (where status = 'finished')::int as finished,
          (select count(*)::int from filtered_requests) as filtered_total
        from all_requests
      )
      select filtered_requests.*, status_counts.filtered_total as total,
        status_counts.to_contact, status_counts.contacted, status_counts.finished
      from status_counts left join filtered_requests on true
      order by "createdAt" desc nulls last, id desc nulls last
      limit ${query.limit} offset ${offset}
    `);
    const rows = result.rows as Array<Record<string, unknown>>;
    const total = Number(rows[0]?.total ?? 0);
    const items = rows
      .filter((row) => row.id != null)
      .map((row) => ({
        id: String(row.id),
        source: row.source,
        propertyId: String(row.propertyId),
        propertyTitle: String(row.propertyTitle),
        city: String(row.city),
        country: String(row.country),
        type: row.type,
        preferredDate: String(row.preferredDate),
        preferredTime: row.preferredTime === null ? null : String(row.preferredTime),
        requesterName: String(row.requesterName),
        requesterPhone: String(row.requesterPhone),
        requesterEmail: row.requesterEmail === null ? null : String(row.requesterEmail),
        message: row.message === null ? null : String(row.message),
        status: row.status,
        statusUpdatedAt:
          row.statusUpdatedAt instanceof Date
            ? row.statusUpdatedAt.toISOString()
            : new Date(String(row.statusUpdatedAt)).toISOString(),
        createdAt:
          row.createdAt instanceof Date
            ? row.createdAt.toISOString()
            : new Date(String(row.createdAt)).toISOString(),
      }));
    return BuilderViewingRequestsPageSchema.parse({
      items,
      counts: {
        to_contact: Number(rows[0]?.to_contact ?? 0),
        contacted: Number(rows[0]?.contacted ?? 0),
        finished: Number(rows[0]?.finished ?? 0),
      },
      pagination: { page: query.page, limit: query.limit, total },
    });
  }

  async updateViewingRequestStatus(
    ownerId: string,
    source: 'enquiry' | 'appointment',
    id: string,
    status: 'to_contact' | 'contacted' | 'finished',
  ) {
    const table = source === 'enquiry' ? enquiries : appointments;
    const [row] = await this.database.db
      .update(table)
      .set({ status, statusUpdatedAt: new Date() })
      .where(
        and(
          eq(table.id, id),
          inArray(
            table.propertyId,
            this.database.db
              .select({ id: properties.id })
              .from(properties)
              .where(and(eq(properties.ownerId, ownerId), isNull(properties.deletedAt))),
          ),
        ),
      )
      .returning({ id: table.id, status: table.status, statusUpdatedAt: table.statusUpdatedAt });
    if (!row) throw new ApiException('NOT_FOUND');
    return BuilderViewingRequestStatusResultSchema.parse({
      ...row,
      statusUpdatedAt: row.statusUpdatedAt.toISOString(),
    });
  }

  async allowanceSummary(ownerId: string) {
    return this.database.transaction(async (tx) => {
      const limit = await this.allowance(tx, ownerId);
      const [usage] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(properties)
        .where(and(eq(properties.ownerId, ownerId), isNull(properties.deletedAt)));
      const used = Number(usage?.count ?? 0);
      return { limit, used, remaining: Math.max(0, limit - used) };
    });
  }

  async getOwned(ownerId: string, id: string) {
    return this.owned(await this.ownedRow(this.database.db, ownerId, id));
  }

  async requestEdit(ownerId: string, id: string, input: PropertyInput) {
    const row = await this.database.transaction(async (tx) => {
      input = await this.locations.canonicalInput(input, tx);
      await this.inventory.validateListing(ownerId, input, tx);
      const original = await this.ownedRow(tx, ownerId, id, true);
      if (original.status === 'deletion_pending') throw new ApiException('CONFLICT');
      const [edit] = await tx
        .select()
        .from(propertyEditRequests)
        .where(
          and(eq(propertyEditRequests.propertyId, id), eq(propertyEditRequests.status, 'pending')),
        )
        .limit(1);
      const [deletion] = await tx
        .select()
        .from(propertyDeletionRequests)
        .where(
          and(
            eq(propertyDeletionRequests.propertyId, id),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        )
        .limit(1);
      if (edit || deletion) throw new ApiException('CONFLICT');
      const media = await this.validateMedia(tx, ownerId, input.mediaIds, id);
      const proposedState = {
        ...propertyValues(input, original.status),
        mediaIds: media.map((item) => item.id),
      };
      await tx.insert(propertyEditRequests).values({
        id: randomUUID(),
        requesterId: ownerId,
        propertyId: id,
        priorState: original,
        proposedState,
        status: 'pending',
      });
      await this.record(tx, ownerId, original, 'listing.edit.requested', original.status);
      return original;
    });
    return this.owned(row);
  }

  async requestDelete(ownerId: string, id: string, reason?: string) {
    const row = await this.database.transaction(async (tx) => {
      const original = await this.ownedRow(tx, ownerId, id, true);
      const [edit] = await tx
        .select()
        .from(propertyEditRequests)
        .where(
          and(eq(propertyEditRequests.propertyId, id), eq(propertyEditRequests.status, 'pending')),
        )
        .limit(1);
      const [deletion] = await tx
        .select()
        .from(propertyDeletionRequests)
        .where(
          and(
            eq(propertyDeletionRequests.propertyId, id),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        )
        .limit(1);
      if (edit || deletion || original.status === 'deletion_pending')
        throw new ApiException('CONFLICT');
      await tx.insert(propertyDeletionRequests).values({
        id: randomUUID(),
        requesterId: ownerId,
        propertyId: id,
        priorState: original,
        reason: reason || null,
        status: 'pending',
      });
      const [updated] = await tx
        .update(properties)
        .set({ status: 'deletion_pending', updatedAt: new Date() })
        .where(
          and(
            eq(properties.id, id),
            eq(properties.status, original.status),
            isNull(properties.deletedAt),
          ),
        )
        .returning();
      if (!updated) throw new ApiException('CONFLICT');
      await this.record(
        tx,
        ownerId,
        updated,
        'listing.deletion.requested',
        original.status,
        reason,
      );
      return updated;
    });
    return this.owned(row);
  }

  async managementPage(
    actorId: string,
    query: { page: number; limit: number; status?: string; q?: string },
    admin = false,
  ) {
    const conditions = [isNull(properties.deletedAt)];
    if (!admin) conditions.push(eq(properties.ownerId, actorId));
    if (query.status) conditions.push(eq(properties.status, query.status));
    if (query.q)
      conditions.push(
        sql`(lower(${properties.title}) like ${'%' + query.q.toLowerCase().replace(/[\\%_]/g, '\\$&') + '%'} or lower(${properties.city}) like ${'%' + query.q.toLowerCase().replace(/[\\%_]/g, '\\$&') + '%'})`,
      );
    const where = and(...conditions);
    const [rows, count] = await Promise.all([
      this.database.db
        .select()
        .from(properties)
        .where(where)
        .orderBy(desc(properties.updatedAt), properties.id)
        .limit(query.limit)
        .offset((query.page - 1) * query.limit),
      this.database.db
        .select({ total: sql<number>`count(*)::int` })
        .from(properties)
        .where(where),
    ]);
    return {
      items: await this.ownedBatch(rows),
      pagination: { page: query.page, limit: query.limit, total: count[0]?.total ?? 0 },
    };
  }
  async pendingListings() {
    const rows = await this.database.db
      .select()
      .from(properties)
      .where(and(eq(properties.status, 'pending'), isNull(properties.deletedAt)))
      .orderBy(properties.createdAt)
      .limit(200);
    return this.ownedBatch(rows);
  }

  async activeListings() {
    const rows = await this.database.db
      .select()
      .from(properties)
      .where(and(eq(properties.status, 'available'), isNull(properties.deletedAt)))
      .orderBy(desc(properties.updatedAt))
      .limit(200);
    return this.ownedBatch(rows);
  }

  async pendingRequests(page = 1, limit = 50) {
    const [edits, deletions] = await Promise.all([
      this.database.db
        .select({ request: propertyEditRequests, row: properties })
        .from(propertyEditRequests)
        .innerJoin(properties, eq(properties.id, propertyEditRequests.propertyId))
        .where(eq(propertyEditRequests.status, 'pending'))
        .orderBy(propertyEditRequests.createdAt)
        .limit(limit + 1)
        .offset((page - 1) * limit),
      this.database.db
        .select({ request: propertyDeletionRequests, row: properties })
        .from(propertyDeletionRequests)
        .innerJoin(properties, eq(properties.id, propertyDeletionRequests.propertyId))
        .where(eq(propertyDeletionRequests.status, 'pending'))
        .orderBy(propertyDeletionRequests.createdAt)
        .limit(limit + 1)
        .offset((page - 1) * limit),
    ]);
    const owned = await this.ownedBatch([
      ...new Map([...edits, ...deletions].map((item) => [item.row.id, item.row])).values(),
    ]);
    const proposedIds = edits.flatMap((item) =>
      Array.isArray((item.request.proposedState as { mediaIds?: unknown }).mediaIds)
        ? (item.request.proposedState as { mediaIds: string[] }).mediaIds
        : [],
    );
    const previews = proposedIds.length
      ? await this.database.db
          .select()
          .from(propertyMedia)
          .where(inArray(propertyMedia.id, proposedIds))
      : [];
    return {
      hasMore: edits.length > limit || deletions.length > limit,
      editRequests: edits.slice(0, limit).map(({ request, row }) => ({
        requestId: request.id,
        property: owned.find((item) => item.id === row.id)!,
        proposedState: {
          ...(request.proposedState as Record<string, unknown>),
          mediaPreview: previews
            .filter(
              (media) =>
                media.ownerId === row.ownerId &&
                ((request.proposedState as { mediaIds: string[] }).mediaIds ?? []).includes(
                  media.id,
                ),
            )
            .map((media) => ({
              id: media.id,
              url: this.mediaUrl(media),
              kind: media.kind,
              altText: media.altText,
            })),
        },
      })),
      deletionRequests: deletions.slice(0, limit).map(({ request, row }) => ({
        requestId: request.id,
        property: owned.find((item) => item.id === row.id)!,
        reason: request.reason,
      })),
    };
  }

  async reviewListing(id: string, action: 'approve' | 'reject', actorId?: string, reason?: string) {
    const row = await this.database.transaction(async (tx) => {
      const [original] = await tx
        .select()
        .from(properties)
        .where(and(eq(properties.id, id), isNull(properties.deletedAt)))
        .for('update')
        .limit(1);
      if (!original || original.status !== 'pending') throw new ApiException('CONFLICT');
      if (action === 'approve')
        await this.inventory.validateListing(
          original.ownerId,
          {
            organizationId: original.organizationId ?? undefined,
            assetId: original.assetId ?? undefined,
            developmentId: original.developmentId ?? undefined,
          },
          tx,
        );
      const [updated] = await tx
        .update(properties)
        .set({ status: action === 'approve' ? 'available' : 'rejected', updatedAt: new Date() })
        .where(
          and(
            eq(properties.id, id),
            eq(properties.status, 'pending'),
            isNull(properties.deletedAt),
          ),
        )
        .returning();
      if (!updated) throw new ApiException('CONFLICT');
      if (actorId)
        await this.record(tx, actorId, updated, `listing.${action}`, original.status, reason);
      return updated;
    });
    return this.owned(row);
  }

  async reviewEdit(
    requestId: string,
    action: 'approve' | 'reject',
    actorId?: string,
    reason?: string,
  ) {
    const row = await this.database.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(propertyEditRequests)
        .where(
          and(eq(propertyEditRequests.id, requestId), eq(propertyEditRequests.status, 'pending')),
        )
        .for('update')
        .limit(1);
      if (!request || request.status !== 'pending') throw new ApiException('CONFLICT');
      const original = await this.ownedRow(tx, request.requesterId, request.propertyId, true);
      if (original.status === 'deletion_pending') throw new ApiException('CONFLICT');
      const nextStatus = action === 'approve' ? 'approved' : 'rejected';
      const [changed] = await tx
        .update(propertyEditRequests)
        .set({ status: nextStatus })
        .where(
          and(eq(propertyEditRequests.id, requestId), eq(propertyEditRequests.status, 'pending')),
        )
        .returning({ id: propertyEditRequests.id });
      if (!changed) throw new ApiException('CONFLICT');
      if (action === 'approve') {
        const state = request.proposedState as Record<string, unknown> & { mediaIds?: string[] };
        const mediaIds = state.mediaIds;
        if (!Array.isArray(mediaIds) || mediaIds.length < 1 || mediaIds.length > 15)
          throw new ApiException('CONFLICT');
        const price =
          state.priceMode === 'contact'
            ? { mode: 'contact', currency: state.priceCurrency }
            : state.priceMode === 'range'
              ? {
                  mode: 'range',
                  currency: state.priceCurrency,
                  minimum: state.priceMinimum,
                  maximum: state.priceMaximum,
                }
              : { mode: state.priceMode, currency: state.priceCurrency, amount: state.priceAmount };
        const parsed = PropertyInputSchema.safeParse({
          title: state.title,
          description: state.description,
          propertyType: state.propertyType,
          listingType: 'sale',
          street: state.street,
          city: state.city,
          cityId: state.cityId ?? undefined,
          country: state.country,
          zip: state.zip,
          latitude: state.latitude == null ? undefined : Number(state.latitude),
          longitude: state.longitude == null ? undefined : Number(state.longitude),
          bedrooms: state.bedrooms,
          bathrooms: state.bathrooms,
          features: state.features ?? [],
          price,
          mediaIds,
          organizationId: state.organizationId ?? undefined,
          assetId: state.assetId ?? undefined,
          developmentId: state.developmentId ?? undefined,
          specifications: state.specifications,
          publicationExpiresAt: state.publicationExpiresAt ?? undefined,
        });
        if (!parsed.success) throw new ApiException('CONFLICT');
        await this.inventory.validateListing(request.requesterId, parsed.data, tx);
        const media = await this.validateMedia(tx, request.requesterId, mediaIds, original.id);
        const canonicalInput = await this.locations.canonicalInput(parsed.data, tx);
        const update = propertyValues(canonicalInput, original.status);
        const [updated] = await tx
          .update(properties)
          .set({ ...update, status: original.status, updatedAt: new Date() })
          .where(eq(properties.id, original.id))
          .returning();
        await tx
          .update(propertyMedia)
          .set({ propertyId: null, displayOrder: null })
          .where(eq(propertyMedia.propertyId, original.id));
        for (const [index, item] of media.entries()) {
          const [attached] = await tx
            .update(propertyMedia)
            .set({ propertyId: original.id, displayOrder: index })
            .where(
              and(
                eq(propertyMedia.id, item.id),
                eq(propertyMedia.ownerId, request.requesterId),
                sql`(${propertyMedia.propertyId} is null or ${propertyMedia.propertyId} = ${original.id})`,
              ),
            )
            .returning({ id: propertyMedia.id });
          if (!attached) throw new ApiException('CONFLICT');
        }
        if (actorId)
          await this.record(
            tx,
            actorId,
            updated!,
            `listing.edit.${action}`,
            original.status,
            reason,
          );
        return updated!;
      }
      if (actorId)
        await this.record(tx, actorId, original, `listing.edit.${action}`, original.status, reason);
      return original;
    });
    return this.owned(row);
  }

  async reviewDeletion(
    propertyId: string,
    action: 'approve' | 'reject',
    actorId?: string,
    reason?: string,
  ) {
    const row = await this.database.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(propertyDeletionRequests)
        .where(
          and(
            eq(propertyDeletionRequests.propertyId, propertyId),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        )
        .for('update')
        .limit(1);
      if (!request || request.status !== 'pending') throw new ApiException('CONFLICT');
      const original = await this.ownedRow(tx, request.requesterId, request.propertyId, true);
      if (original.status !== 'deletion_pending') throw new ApiException('CONFLICT');
      const [changed] = await tx
        .update(propertyDeletionRequests)
        .set({ status: action === 'approve' ? 'approved' : 'rejected' })
        .where(
          and(
            eq(propertyDeletionRequests.id, request.id),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        )
        .returning({ id: propertyDeletionRequests.id });
      if (!changed) throw new ApiException('CONFLICT');
      if (action === 'approve') {
        const [updated] = await tx
          .update(properties)
          .set({ deletedAt: new Date(), updatedAt: new Date() })
          .where(
            and(
              eq(properties.id, original.id),
              eq(properties.status, 'deletion_pending'),
              isNull(properties.deletedAt),
            ),
          )
          .returning();
        if (!updated) throw new ApiException('CONFLICT');
        if (actorId)
          await this.record(
            tx,
            actorId,
            updated,
            'listing.deletion.approve',
            original.status,
            reason,
          );
        return updated;
      }
      const prior = request.priorState as PropertyRow;
      const [updated] = await tx
        .update(properties)
        .set({
          title: prior.title,
          description: prior.description,
          propertyType: prior.propertyType,
          listingType: prior.listingType,
          status: prior.status,
          street: prior.street,
          city: prior.city,
          cityId: prior.cityId ?? null,
          country: prior.country,
          zip: prior.zip,
          latitude: prior.latitude,
          longitude: prior.longitude,
          bedrooms: prior.bedrooms,
          bathrooms: prior.bathrooms,
          features: prior.features,
          priceMode: prior.priceMode,
          priceCurrency: prior.priceCurrency,
          priceAmount: prior.priceAmount,
          priceMinimum: prior.priceMinimum,
          priceMaximum: prior.priceMaximum,
          legacyPriceText: prior.legacyPriceText,
          createdAt: new Date(prior.createdAt),
          updatedAt: new Date(prior.updatedAt),
          deletedAt: prior.deletedAt ? new Date(prior.deletedAt) : null,
        })
        .where(
          and(
            eq(properties.id, original.id),
            eq(properties.status, 'deletion_pending'),
            isNull(properties.deletedAt),
          ),
        )
        .returning();
      if (!updated) throw new ApiException('CONFLICT');
      if (actorId)
        await this.record(tx, actorId, updated, 'listing.deletion.reject', original.status, reason);
      return updated;
    });
    return this.owned(row);
  }

  async directAdminUpdate(id: string, input: PropertyInput, actorId?: string) {
    const row = await this.database.transaction(async (tx) => {
      input = await this.locations.canonicalInput(input, tx);
      const [original] = await tx
        .select()
        .from(properties)
        .where(and(eq(properties.id, id), isNull(properties.deletedAt)))
        .for('update')
        .limit(1);
      if (!original) throw new ApiException('NOT_FOUND');
      const [edit] = await tx
        .select()
        .from(propertyEditRequests)
        .where(
          and(eq(propertyEditRequests.propertyId, id), eq(propertyEditRequests.status, 'pending')),
        )
        .limit(1);
      const [deletion] = await tx
        .select()
        .from(propertyDeletionRequests)
        .where(
          and(
            eq(propertyDeletionRequests.propertyId, id),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        )
        .limit(1);
      if (edit || deletion || original.status === 'deletion_pending')
        throw new ApiException('CONFLICT');
      await this.inventory.validateListing(original.ownerId, input, tx);
      const media = await this.validateMedia(tx, original.ownerId, input.mediaIds, id);
      const [updated] = await tx
        .update(properties)
        .set({ ...propertyValues(input, original.status), updatedAt: new Date() })
        .where(eq(properties.id, id))
        .returning();
      if (!updated) throw new ApiException('CONFLICT');
      await tx
        .update(propertyMedia)
        .set({ propertyId: null, displayOrder: null })
        .where(eq(propertyMedia.propertyId, id));
      for (const [index, item] of media.entries()) {
        const [attached] = await tx
          .update(propertyMedia)
          .set({ propertyId: id, displayOrder: index })
          .where(
            and(
              eq(propertyMedia.id, item.id),
              eq(propertyMedia.ownerId, original.ownerId),
              sql`(${propertyMedia.propertyId} is null or ${propertyMedia.propertyId} = ${id})`,
            ),
          )
          .returning({ id: propertyMedia.id });
        if (!attached) throw new ApiException('CONFLICT');
      }
      if (actorId)
        await this.record(tx, actorId, updated, 'listing.admin.updated', original.status);
      return updated;
    });
    return this.owned(row);
  }

  async directAdminDelete(id: string, actorId?: string) {
    const row = await this.database.transaction(async (tx) => {
      const [original] = await tx
        .select()
        .from(properties)
        .where(and(eq(properties.id, id), isNull(properties.deletedAt)))
        .for('update')
        .limit(1);
      if (!original || original.status !== 'available') throw new ApiException('CONFLICT');
      const [edit] = await tx
        .select()
        .from(propertyEditRequests)
        .where(
          and(eq(propertyEditRequests.propertyId, id), eq(propertyEditRequests.status, 'pending')),
        )
        .limit(1);
      const [deletion] = await tx
        .select()
        .from(propertyDeletionRequests)
        .where(
          and(
            eq(propertyDeletionRequests.propertyId, id),
            eq(propertyDeletionRequests.status, 'pending'),
          ),
        )
        .limit(1);
      if (edit || deletion) throw new ApiException('CONFLICT');
      const [updated] = await tx
        .update(properties)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(properties.id, id),
            eq(properties.status, 'available'),
            isNull(properties.deletedAt),
          ),
        )
        .returning();
      if (!updated) throw new ApiException('CONFLICT');
      if (actorId)
        await this.record(tx, actorId, updated, 'listing.admin.deleted', original.status);
      return updated;
    });
    return this.owned(row);
  }
}
