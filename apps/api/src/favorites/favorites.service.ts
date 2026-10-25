import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import type { PropertyCard } from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { favorites } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { PropertiesService } from '../properties/properties.service.js';

@Injectable()
export class FavoritesService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(PropertiesService) private readonly properties: PropertiesService,
  ) {}

  async list(userId: string) {
    const rows = await this.database.db
      .select()
      .from(favorites)
      .where(eq(favorites.userId, userId))
      .orderBy(asc(favorites.createdAt), asc(favorites.id));
    return Promise.all(
      rows.map(async (favorite) => {
        try {
          const detail = await this.properties.propertyDetail(favorite.propertyId);
          const cover = detail.media.find((item) => item.kind === 'image');
          const property: PropertyCard = {
            id: detail.id,
            title: detail.title,
            propertyType: detail.propertyType,
            listingType: detail.listingType,
            city: detail.city,
            country: detail.country,
            bedrooms: detail.bedrooms,
            bathrooms: detail.bathrooms,
            price: detail.price,
            legacyPriceText: detail.legacyPriceText,
            coverMedia: cover ? { ...cover, kind: 'image' as const } : null,
            builder: detail.builder,
            createdAt: detail.createdAt,
          };
          return {
            propertyId: favorite.propertyId,
            createdAt: favorite.createdAt.toISOString(),
            property,
            unavailable: false as const,
          };
        } catch (error) {
          if (!(error instanceof ApiException) || error.code !== 'NOT_FOUND') throw error;
          return {
            propertyId: favorite.propertyId,
            createdAt: favorite.createdAt.toISOString(),
            property: null,
            unavailable: true as const,
          };
        }
      }),
    );
  }

  async add(userId: string, propertyId: string) {
    // Validates active builder and public availability before creating a saved link.
    await this.properties.propertyDetail(propertyId);
    const [inserted] = await this.database.db
      .insert(favorites)
      .values({ id: randomUUID(), userId, propertyId })
      .onConflictDoNothing({ target: [favorites.userId, favorites.propertyId] })
      .returning();
    const [existing] = inserted
      ? [inserted]
      : await this.database.db
          .select()
          .from(favorites)
          .where(and(eq(favorites.userId, userId), eq(favorites.propertyId, propertyId)));
    if (!existing) throw new ApiException('NOT_FOUND');
    return {
      favorite: { propertyId, createdAt: existing.createdAt.toISOString() },
      created: Boolean(inserted),
    };
  }

  async remove(userId: string, propertyId: string) {
    const [removed] = await this.database.db
      .delete(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.propertyId, propertyId)))
      .returning({ id: favorites.id });
    if (!removed) throw new ApiException('FAVORITE_NOT_FOUND');
  }
}
