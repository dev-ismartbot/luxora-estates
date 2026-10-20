import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import {
  compareMoney,
  convertCurrencyAmount,
  type AdminDashboard,
  type Currency,
  type PropertyInput,
  type PropertySearchQuery,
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
  users,
} from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { ExchangeRatesService } from './exchange-rates.service.js';
import { SubscriptionService } from '../subscription/subscription.service.js';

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
    title: input.title,
    description: input.description,
    propertyType: input.propertyType,
    listingType: 'sale',
    status,
    street: input.street,
    city: input.city,
    country: input.country,
    zip: input.zip,
    latitude: String(input.latitude),
    longitude: String(input.longitude),
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    features: input.features,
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
    ownerId: row.ownerId,
    title: row.title,
    description: row.description,
    propertyType: row.propertyType,
    listingType: row.listingType,
    status: row.status,
    street: row.street,
    city: row.city,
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

  private async publicRows(query: PropertySearchQuery) {
    const conditions = [
      eq(properties.status, 'available'),
      isNull(properties.deletedAt),
      eq(users.role, 'builder'),
      isNull(users.deletedAt),
    ];
    if (query.country)
      conditions.push(sql`lower(btrim(${properties.country})) = lower(btrim(${query.country}))`);
    if (query.city)
      conditions.push(sql`lower(btrim(${properties.city})) = lower(btrim(${query.city}))`);
    if (query.propertyType)
      conditions.push(
        sql`lower(btrim(${properties.propertyType})) = lower(btrim(${query.propertyType}))`,
      );
    if (query.minBedrooms !== undefined)
      conditions.push(gte(properties.bedrooms, query.minBedrooms));

    const rows = await this.database.db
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
      .where(and(...conditions))
      .orderBy(desc(properties.createdAt), asc(properties.id));

    return rows.filter(({ property }) => {
      if (query.latitude === undefined || query.longitude === undefined) return true;
      if (property.latitude === null || property.longitude === null) return false;
      const radians = (degrees: number) => (degrees * Math.PI) / 180;
      const lat = Number(property.latitude);
      const lon = Number(property.longitude);
      const deltaLat = radians(lat - query.latitude);
      const deltaLon = radians(lon - query.longitude);
      const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(radians(query.latitude)) * Math.cos(radians(lat)) * Math.sin(deltaLon / 2) ** 2;
      const distance = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return distance <= (query.radiusKm ?? 250);
    });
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
    return rows.map(({ property, builder, photo }) => ({
      id: property.id,
      title: property.title,
      propertyType: property.propertyType,
      listingType: property.listingType,
      city: property.city,
      country: property.country,
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      price: this.displayPrice(property),
      legacyPriceText: property.legacyPriceText,
      coverMedia: byProperty.get(property.id)?.[0]
        ? {
            id: byProperty.get(property.id)![0]!.id,
            url: this.mediaUrl(byProperty.get(property.id)![0]!),
            kind: byProperty.get(property.id)![0]!.kind,
            displayOrder: byProperty.get(property.id)![0]!.displayOrder,
          }
        : null,
      builder: this.publicBuilder(builder, photo ?? undefined),
      createdAt: property.createdAt.toISOString(),
    }));
  }

  async exchangeRateSummary() {
    const rates = await this.exchangeRates.getRates();
    return { base: 'INR' as const, ratesToInr: rates.ratesToInr, updatedAt: rates.updatedAt };
  }

  async search(query: PropertySearchQuery) {
    const visible = await this.publicRows(query);
    let filtered = visible;
    if (query.maxPriceInr !== undefined) {
      const maxPriceInr = query.maxPriceInr;
      const rates = await this.exchangeRates.getRates();
      filtered = visible.filter(({ property }) => {
        const price = this.displayPrice(property);
        if (!price || price.mode === 'contact') return false;
        const amount = price.mode === 'range' ? price.minimum : price.amount;
        const inr = convertCurrencyAmount(
          amount,
          price.currency as Currency,
          'INR',
          rates.ratesToInr,
        );
        if (inr === null) throw new ApiException('DEPENDENCY_UNAVAILABLE');
        return compareMoney(inr, maxPriceInr) <= 0;
      });
    }
    const cards = await this.cards(filtered);
    if (query.page === undefined || query.limit === undefined) return cards;
    const offset = (query.page - 1) * query.limit;
    return {
      items: cards.slice(offset, offset + query.limit),
      pagination: { page: query.page, limit: query.limit, total: cards.length },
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
      title: property.title,
      description: property.description,
      propertyType: property.propertyType,
      listingType: property.listingType,
      street: property.street,
      city: property.city,
      country: property.country,
      zip: property.zip,
      latitude: property.latitude === null ? null : Number(property.latitude),
      longitude: property.longitude === null ? null : Number(property.longitude),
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
      })),
      builder: this.publicBuilder(row.builder, row.photo ?? undefined),
      createdAt: property.createdAt.toISOString(),
      updatedAt: property.updatedAt.toISOString(),
    };
  }

  async builderProperties(builderId: string) {
    const [builder] = await this.database.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, builderId), eq(users.role, 'builder'), isNull(users.deletedAt)));
    if (!builder) throw new ApiException('NOT_FOUND');
    const rows = await this.publicRows({});
    return this.cards(rows.filter(({ property }) => property.ownerId === builderId));
  }

  async searchOptions(country?: string) {
    const conditions = [
      eq(properties.status, 'available'),
      isNull(properties.deletedAt),
      isNull(users.deletedAt),
    ];
    if (country)
      conditions.push(sql`lower(btrim(${properties.country})) = lower(btrim(${country}))`);
    const rows = await this.database.db
      .selectDistinct({ city: properties.city })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(and(...conditions))
      .orderBy(asc(properties.city));
    return rows.map((row) => row.city);
  }

  async countries() {
    const rows = await this.database.db
      .selectDistinct({ country: properties.country })
      .from(properties)
      .innerJoin(users, eq(properties.ownerId, users.id))
      .where(
        and(
          eq(properties.status, 'available'),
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

  async maximumPrice(country?: string, city?: string, propertyType?: string) {
    const query: PropertySearchQuery = {};
    if (country !== undefined) query.country = country;
    if (city !== undefined) query.city = city;
    if (propertyType !== undefined) query.propertyType = propertyType;
    const rows = await this.publicRows(query);
    const rates = await this.exchangeRates.getRates();
    let maximum: string | null = null;
    for (const { property } of rows) {
      const price = this.displayPrice(property);
      if (!price || price.mode === 'contact') continue;
      const amount = price.mode === 'range' ? price.minimum : price.amount;
      const inr = convertCurrencyAmount(
        amount,
        price.currency as Currency,
        'INR',
        rates.ratesToInr,
      );
      if (inr === null) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      if (maximum === null || compareMoney(maximum, inr) < 0) maximum = inr;
    }
    return { maxPriceInr: maximum };
  }

  private async allowance(tx: DatabaseTransaction, userId: string): Promise<number> {
    return (await this.subscriptions.effectiveAllowance(tx, userId)).limit;
  }

  private async validateMedia(
    tx: DatabaseTransaction,
    ownerId: string,
    mediaIds: string[],
    propertyId?: string,
  ) {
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

  async create(ownerId: string, input: PropertyInput) {
    const id = randomUUID();
    const row = await this.database.transaction(async (tx) => {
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
      .orderBy(desc(properties.createdAt));
    return Promise.all(rows.map((row) => this.owned(row)));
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
      return updated;
    });
    return this.owned(row);
  }

  async pendingListings() {
    const rows = await this.database.db
      .select()
      .from(properties)
      .where(and(eq(properties.status, 'pending'), isNull(properties.deletedAt)))
      .orderBy(properties.createdAt);
    return Promise.all(rows.map((row) => this.owned(row)));
  }

  async activeListings() {
    const rows = await this.database.db
      .select()
      .from(properties)
      .where(and(eq(properties.status, 'available'), isNull(properties.deletedAt)))
      .orderBy(desc(properties.updatedAt));
    return Promise.all(rows.map((row) => this.owned(row)));
  }

  async pendingRequests() {
    const [edits, deletions] = await Promise.all([
      this.database.db
        .select({ request: propertyEditRequests, row: properties })
        .from(propertyEditRequests)
        .innerJoin(properties, eq(properties.id, propertyEditRequests.propertyId))
        .where(eq(propertyEditRequests.status, 'pending'))
        .orderBy(propertyEditRequests.createdAt),
      this.database.db
        .select({ request: propertyDeletionRequests, row: properties })
        .from(propertyDeletionRequests)
        .innerJoin(properties, eq(properties.id, propertyDeletionRequests.propertyId))
        .where(eq(propertyDeletionRequests.status, 'pending'))
        .orderBy(propertyDeletionRequests.createdAt),
    ]);
    return {
      editRequests: await Promise.all(
        edits.map(async ({ request, row }) => ({
          requestId: request.id,
          property: await this.owned(row),
          proposedState: request.proposedState,
        })),
      ),
      deletionRequests: await Promise.all(
        deletions.map(async ({ request, row }) => ({
          requestId: request.id,
          property: await this.owned(row),
          reason: request.reason,
        })),
      ),
    };
  }

  async reviewListing(id: string, action: 'approve' | 'reject') {
    const row = await this.database.transaction(async (tx) => {
      const [original] = await tx
        .select()
        .from(properties)
        .where(and(eq(properties.id, id), isNull(properties.deletedAt)))
        .for('update')
        .limit(1);
      if (!original || original.status !== 'pending') throw new ApiException('CONFLICT');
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
      return updated;
    });
    return this.owned(row);
  }

  async reviewEdit(requestId: string, action: 'approve' | 'reject') {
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
        const media = await this.validateMedia(tx, request.requesterId, mediaIds, original.id);
        const update = { ...state };
        delete update.mediaIds;
        delete update.status;
        delete update.ownerId;
        delete update.id;
        delete update.createdAt;
        delete update.deletedAt;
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
        return updated!;
      }
      return original;
    });
    return this.owned(row);
  }

  async reviewDeletion(propertyId: string, action: 'approve' | 'reject') {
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
      return updated;
    });
    return this.owned(row);
  }

  async directAdminUpdate(id: string, input: PropertyInput) {
    const row = await this.database.transaction(async (tx) => {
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
      return updated;
    });
    return this.owned(row);
  }

  async directAdminDelete(id: string) {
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
      return updated;
    });
    return this.owned(row);
  }
}
