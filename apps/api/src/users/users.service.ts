import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type {
  Profile,
  PublicBuilder,
  PublicBuilderPageQuery,
  UpdateProfile,
} from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { propertyMedia, users } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { AccountDeletionService } from './account-deletion.service.js';
import { SubscriptionService } from '../subscription/subscription.service.js';

type UserRow = typeof users.$inferSelect;
type MediaRow = typeof propertyMedia.$inferSelect;
const photoUrl = (media: MediaRow | undefined, ownerId: string): string | null =>
  media?.ownerId === ownerId && media.uploadStatus === 'uploaded'
    ? `/api/v1/media/${media.id}/content.${media.url.split('.').at(-1)}`
    : null;
const specializations = (value: unknown): string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : [];

@Injectable()
export class UsersService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AccountDeletionService) private readonly deletion: AccountDeletionService,
    @Inject(SubscriptionService) private readonly subscriptions: SubscriptionService,
  ) {}

  private async photo(mediaId: string | null): Promise<MediaRow | undefined> {
    if (!mediaId) return undefined;
    const [row] = await this.database.db
      .select()
      .from(propertyMedia)
      .where(eq(propertyMedia.id, mediaId));
    return row;
  }

  private ownSerializer(user: UserRow, photo: MediaRow | undefined): Omit<Profile, 'entitlement'> {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as Profile['role'],
      phone: user.phone,
      bio: user.bio,
      photoMediaId: user.photoMediaId,
      photoUrl: photoUrl(photo, user.id),
      company: user.company,
      specializations: specializations(user.specializations),
      createdAt: user.createdAt.toISOString(),
    };
  }

  private publicSerializer(user: UserRow, photo: MediaRow | undefined): PublicBuilder {
    return {
      id: user.id,
      name: user.name,
      photoUrl: photoUrl(photo, user.id),
      bio: user.bio,
      phone: user.phone,
      company: user.company,
      specializations: specializations(user.specializations),
      createdAt: user.createdAt.toISOString(),
    };
  }

  async getOwn(userId: string): Promise<Profile> {
    const [user] = await this.database.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));
    if (!user) throw new ApiException('NOT_FOUND');
    return {
      ...this.ownSerializer(user, await this.photo(user.photoMediaId)),
      entitlement: await this.subscriptions.profileAllowance(userId),
    };
  }

  async updateOwn(userId: string, input: UpdateProfile): Promise<Profile> {
    if (
      (input.company !== undefined || input.specializations !== undefined) &&
      (await this.getRole(userId)) !== 'builder'
    )
      throw new ApiException('FORBIDDEN');
    try {
      const user = await this.database.transaction(async (tx) => {
        const [current] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
        if (!current || current.deletedAt) throw new ApiException('NOT_FOUND');
        if (input.photoMediaId) {
          const [media] = await tx
            .select()
            .from(propertyMedia)
            .where(
              and(eq(propertyMedia.id, input.photoMediaId), eq(propertyMedia.ownerId, userId)),
            );
          if (
            !media ||
            media.kind !== 'image' ||
            media.propertyId !== null ||
            media.uploadStatus !== 'uploaded'
          )
            throw new ApiException('NOT_FOUND');
        }
        const [updated] = await tx
          .update(users)
          .set({
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
            ...(input.bio !== undefined ? { bio: input.bio } : {}),
            ...(input.photoMediaId !== undefined ? { photoMediaId: input.photoMediaId } : {}),
            ...(input.company !== undefined ? { company: input.company } : {}),
            ...(input.specializations !== undefined
              ? { specializations: input.specializations }
              : {}),
          })
          .where(eq(users.id, userId))
          .returning();
        return updated!;
      });
      return {
        ...this.ownSerializer(user, await this.photo(user.photoMediaId)),
        entitlement: await this.subscriptions.profileAllowance(userId),
      };
    } catch (error) {
      if (error instanceof ApiException) throw error;
      if (
        error &&
        typeof error === 'object' &&
        'cause' in error &&
        (error.cause as { code?: string })?.code === '23505'
      ) {
        if (typeof input.company === 'string') {
          const [companyOwner] = await this.database.db
            .select({ id: users.id })
            .from(users)
            .where(
              and(
                eq(users.role, 'builder'),
                isNull(users.deletedAt),
                sql`lower(btrim(${users.company})) = lower(btrim(${input.company}))`,
                sql`${users.id} <> ${userId}`,
              ),
            )
            .limit(1);
          if (companyOwner) throw new ApiException('COMPANY_IN_USE');
        }
        throw new ApiException('CONFLICT');
      }
      throw error;
    }
  }

  private async getRole(userId: string): Promise<string | undefined> {
    const [user] = await this.database.db
      .select({ role: users.role })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));
    return user?.role;
  }

  async publicBuilders(
    query: PublicBuilderPageQuery = {},
  ): Promise<
    | PublicBuilder[]
    | { items: PublicBuilder[]; pagination: { page: number; limit: number; total: number } }
  > {
    const conditions = [eq(users.role, 'builder'), isNull(users.deletedAt)];
    if (query.q) {
      const search = `%${query.q.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
      conditions.push(sql`(${users.company} ilike ${search} or ${users.name} ilike ${search})`);
    }
    let request = this.database.db
      .select({ user: users, media: propertyMedia })
      .from(users)
      .leftJoin(
        propertyMedia,
        and(
          eq(users.photoMediaId, propertyMedia.id),
          eq(users.id, propertyMedia.ownerId),
          eq(propertyMedia.uploadStatus, 'uploaded'),
        ),
      )
      .where(and(...conditions))
      .orderBy(desc(users.createdAt), desc(users.id));
    if (query.page && query.limit) {
      request = request.limit(query.limit).offset((query.page - 1) * query.limit) as typeof request;
    }
    const rows = await request;
    const items = rows.map(({ user, media }) => this.publicSerializer(user, media ?? undefined));
    if (!query.page || !query.limit) return items;
    const [count] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(and(...conditions));
    return {
      items,
      pagination: { page: query.page, limit: query.limit, total: count?.total ?? 0 },
    };
  }

  async publicBuilder(id: string): Promise<PublicBuilder> {
    const [row] = await this.database.db
      .select({ user: users, media: propertyMedia })
      .from(users)
      .leftJoin(
        propertyMedia,
        and(
          eq(users.photoMediaId, propertyMedia.id),
          eq(users.id, propertyMedia.ownerId),
          eq(propertyMedia.uploadStatus, 'uploaded'),
        ),
      )
      .where(and(eq(users.id, id), eq(users.role, 'builder'), isNull(users.deletedAt)));
    if (!row) throw new ApiException('NOT_FOUND');
    return this.publicSerializer(row.user, row.media ?? undefined);
  }

  async adminUser(id: string) {
    const [user] = await this.database.db.select().from(users).where(eq(users.id, id));
    if (!user) throw new ApiException('NOT_FOUND');
    return this.adminSerializer(user);
  }

  async adminUsers() {
    const rows = await this.database.db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt), desc(users.id));
    return rows.map((user) => this.adminSerializer(user));
  }

  private adminSerializer(user: UserRow) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      bio: user.bio,
      photoMediaId: user.photoMediaId,
      company: user.company,
      specializations: specializations(user.specializations),
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      deletedAt: user.deletedAt?.toISOString() ?? null,
    };
  }

  deleteOwn(userId: string): Promise<void> {
    return this.deletion.softDelete(userId);
  }

  deleteAdmin(targetUserId: string): Promise<void> {
    return this.deletion.softDelete(targetUserId);
  }
}
