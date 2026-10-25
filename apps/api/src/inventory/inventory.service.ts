import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql, desc } from 'drizzle-orm';
import type {
  z,
  OrganizationInputSchema,
  DevelopmentInputSchema,
  BuildingInputSchema,
  UnitTypeInputSchema,
  AssetInputSchema,
} from '@luxora/contracts';
import {
  DatabaseService,
  type Database,
  type DatabaseTransaction,
} from '../db/database.service.js';
import {
  organizations,
  organizationMemberships,
  organizationOffices,
  developments,
  buildings,
  unitTypes,
  realAssets,
  listingDrafts,
  properties,
  auditEvents,
} from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { LocationsService } from '../locations/locations.service.js';

@Injectable()
export class InventoryService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(LocationsService) private readonly locations: LocationsService,
  ) {}
  async access(
    tx: Database | DatabaseTransaction,
    actorId: string,
    organizationId: string,
    write = true,
  ) {
    const [org] = await tx
      .select()
      .from(organizations)
      .where(and(eq(organizations.id, organizationId), isNull(organizations.deletedAt)))
      .limit(1);
    if (!org) throw new ApiException('NOT_FOUND');
    const [membership] = await tx
      .select()
      .from(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.userId, actorId),
          isNull(organizationMemberships.revokedAt),
        ),
      )
      .limit(1);
    if (org.ownerId !== actorId && (!membership || (write && membership.role === 'viewer')))
      throw new ApiException('NOT_FOUND');
    return org;
  }
  async summary(actorId: string) {
    const memberships = await this.database.db
      .select()
      .from(organizationMemberships)
      .where(
        and(eq(organizationMemberships.userId, actorId), isNull(organizationMemberships.revokedAt)),
      );
    const items = await this.database.db
      .select()
      .from(organizations)
      .where(
        and(
          isNull(organizations.deletedAt),
          sql`(${organizations.ownerId}=${actorId} or ${organizations.id} in (select organization_id from ${organizationMemberships} where user_id=${actorId} and revoked_at is null))`,
        ),
      )
      .limit(100);
    const ids = items.map((row) => row.id);
    if (!ids.length)
      return {
        organizations: [],
        memberships,
        developments: [],
        buildings: [],
        unitTypes: [],
        assets: [],
        offices: [],
      };
    const orgCondition = sql`organization_id in (${sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`,`,
    )})`;
    const projects = await this.database.db
      .select()
      .from(developments)
      .where(and(orgCondition, isNull(developments.deletedAt)))
      .limit(200);
    const projectIds = projects.map((row) => row.id);
    const projectCondition = projectIds.length
      ? sql`development_id in (${sql.join(
          projectIds.map((id) => sql`${id}::uuid`),
          sql`,`,
        )})`
      : sql`false`;
    return {
      organizations: items,
      memberships,
      developments: projects,
      buildings: await this.database.db.select().from(buildings).where(projectCondition).limit(500),
      unitTypes: await this.database.db.select().from(unitTypes).where(projectCondition).limit(500),
      assets: await this.database.db
        .select()
        .from(realAssets)
        .where(and(orgCondition, isNull(realAssets.deletedAt)))
        .limit(500),
      offices: await this.database.db
        .select()
        .from(organizationOffices)
        .where(orgCondition)
        .limit(100),
    };
  }
  async createOrganization(actorId: string, input: z.infer<typeof OrganizationInputSchema>) {
    return this.database.transaction(async (tx) => {
      const id = randomUUID();
      const [row] = await tx
        .insert(organizations)
        .values({ id, ownerId: actorId, ...input })
        .returning();
      await tx
        .insert(organizationMemberships)
        .values({ id: randomUUID(), organizationId: id, userId: actorId, role: 'owner' });
      await tx.insert(auditEvents).values({
        id: randomUUID(),
        actorId,
        organizationId: id,
        action: 'organization.created',
        resourceType: 'organization',
        resourceId: id,
      });
      return row;
    });
  }
  async createOffice(
    actorId: string,
    input: {
      organizationId: string;
      name: string;
      country: string;
      city: string;
      cityId?: string;
      address?: string;
      phone?: string;
    },
  ) {
    return this.database.transaction(async (tx) => {
      await this.access(tx, actorId, input.organizationId);
      input = await this.locations.canonicalInput(input, tx);
      const [row] = await tx
        .insert(organizationOffices)
        .values({ id: randomUUID(), ...input })
        .returning();
      return row;
    });
  }
  async createDevelopment(actorId: string, input: z.infer<typeof DevelopmentInputSchema>) {
    return this.database.transaction(async (tx) => {
      await this.access(tx, actorId, input.organizationId);
      input = await this.locations.canonicalInput(input, tx);
      const [row] = await tx
        .insert(developments)
        .values({ id: randomUUID(), ...input })
        .returning();
      return row;
    });
  }
  private async project(tx: Database | DatabaseTransaction, actorId: string, id: string) {
    const [row] = await tx
      .select()
      .from(developments)
      .where(and(eq(developments.id, id), isNull(developments.deletedAt)))
      .limit(1);
    if (!row) throw new ApiException('NOT_FOUND');
    await this.access(tx, actorId, row.organizationId);
    return row;
  }
  async createBuilding(actorId: string, input: z.infer<typeof BuildingInputSchema>) {
    return this.database.transaction(async (tx) => {
      await this.project(tx, actorId, input.developmentId);
      const [row] = await tx
        .insert(buildings)
        .values({ id: randomUUID(), ...input })
        .returning();
      return row;
    });
  }
  async createUnitType(actorId: string, input: z.infer<typeof UnitTypeInputSchema>) {
    return this.database.transaction(async (tx) => {
      await this.project(tx, actorId, input.developmentId);
      const [row] = await tx
        .insert(unitTypes)
        .values({ id: randomUUID(), ...input })
        .returning();
      return row;
    });
  }
  async createAsset(actorId: string, input: z.infer<typeof AssetInputSchema>) {
    return this.database.transaction(async (tx) => {
      await this.access(tx, actorId, input.organizationId);
      input = await this.locations.canonicalInput(input, tx);
      if (input.developmentId) {
        const project = await this.project(tx, actorId, input.developmentId);
        if (project.organizationId !== input.organizationId) throw new ApiException('NOT_FOUND');
      }
      for (const [id, table] of [
        [input.buildingId, buildings],
        [input.unitTypeId, unitTypes],
      ] as const) {
        if (id) {
          const [record] = await tx.select().from(table).where(eq(table.id, id)).limit(1);
          if (!record || record.developmentId !== input.developmentId)
            throw new ApiException('NOT_FOUND');
        }
      }
      const [row] = await tx
        .insert(realAssets)
        .values({ id: randomUUID(), ...input })
        .returning();
      return row;
    });
  }
  async validateListing(
    actorId: string,
    input: { organizationId?: string; assetId?: string; developmentId?: string },
    tx: Database | DatabaseTransaction = this.database.db,
  ) {
    if (input.assetId && input.developmentId)
      throw new ApiException('VALIDATION_FAILED', {
        assetId: ['Choose a physical asset or a development offer.'],
      });
    if (!input.organizationId) {
      if (input.assetId || input.developmentId) throw new ApiException('NOT_FOUND');
      return;
    }
    await this.access(tx, actorId, input.organizationId);
    if (input.assetId) {
      const [asset] = await tx
        .select()
        .from(realAssets)
        .where(and(eq(realAssets.id, input.assetId), isNull(realAssets.deletedAt)))
        .limit(1);
      if (!asset || asset.organizationId !== input.organizationId)
        throw new ApiException('NOT_FOUND');
    }
    if (input.developmentId) {
      const project = await this.project(tx, actorId, input.developmentId);
      if (project.organizationId !== input.organizationId) throw new ApiException('NOT_FOUND');
      const [configuration] = await tx
        .select({ id: unitTypes.id })
        .from(unitTypes)
        .where(eq(unitTypes.developmentId, project.id))
        .limit(1);
      if (!configuration)
        throw new ApiException('VALIDATION_FAILED', {
          developmentId: [
            'Add at least one unit configuration before publishing a development offer.',
          ],
        });
    }
  }
  async drafts(actorId: string) {
    return this.database.db
      .select({
        id: listingDrafts.id,
        title: listingDrafts.title,
        propertyId: listingDrafts.propertyId,
        version: listingDrafts.version,
        updatedAt: listingDrafts.updatedAt,
      })
      .from(listingDrafts)
      .where(eq(listingDrafts.ownerId, actorId))
      .orderBy(desc(listingDrafts.updatedAt))
      .limit(100);
  }
  async draft(actorId: string, id: string) {
    const [row] = await this.database.db
      .select()
      .from(listingDrafts)
      .where(and(eq(listingDrafts.id, id), eq(listingDrafts.ownerId, actorId)))
      .limit(1);
    if (!row) throw new ApiException('NOT_FOUND');
    return row;
  }
  async saveDraft(
    actorId: string,
    id: string,
    input: {
      title: string;
      propertyId?: string;
      payload: Record<string, unknown>;
      version?: number;
    },
  ) {
    if (Buffer.byteLength(JSON.stringify(input.payload)) > 64 * 1024)
      throw new ApiException('PAYLOAD_TOO_LARGE');
    return this.database.transaction(async (tx) => {
      if (input.propertyId) {
        const [p] = await tx
          .select({ id: properties.id })
          .from(properties)
          .where(
            and(
              eq(properties.id, input.propertyId),
              eq(properties.ownerId, actorId),
              isNull(properties.deletedAt),
            ),
          )
          .limit(1);
        if (!p) throw new ApiException('NOT_FOUND');
      }
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${id}))`);
      const [current] = await tx
        .select()
        .from(listingDrafts)
        .where(eq(listingDrafts.id, id))
        .for('update');
      if (current && current.ownerId !== actorId) throw new ApiException('NOT_FOUND');
      if (current && input.version !== current.version) throw new ApiException('CONFLICT');
      const values = {
        title: input.title,
        payload: input.payload,
        propertyId: input.propertyId ?? null,
        updatedAt: new Date(),
      };
      const [row] = current
        ? await tx
            .update(listingDrafts)
            .set({ ...values, version: current.version + 1 })
            .where(eq(listingDrafts.id, id))
            .returning()
        : await tx
            .insert(listingDrafts)
            .values({ id, ownerId: actorId, ...values })
            .returning();
      return row;
    });
  }
  async deleteDraft(actorId: string, id: string) {
    await this.database.db
      .delete(listingDrafts)
      .where(and(eq(listingDrafts.id, id), eq(listingDrafts.ownerId, actorId)));
  }
}
