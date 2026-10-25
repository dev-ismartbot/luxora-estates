import { randomUUID, createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import { properties, propertyMedia, users, mediaAssets } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import type { Principal } from '@luxora/contracts';
import {
  inspectMedia,
  PROFILE_PHOTO_LIMIT,
  PROPERTY_FILE_LIMIT,
  type ParsedUpload,
} from './multipart.js';
import { MediaStorage } from './storage.js';

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

@Injectable()
export class MediaService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(MediaStorage) private readonly storage: MediaStorage,
  ) {}

  async upload(ownerId: string, role: string, upload: ParsedUpload) {
    const inspected = inspectMedia(upload.bytes);
    if (upload.purpose === 'profile-photo') {
      if (inspected.kind !== 'image') throw new ApiException('UNSUPPORTED_MEDIA_TYPE');
      if (upload.bytes.byteLength >= PROFILE_PHOTO_LIMIT)
        throw new ApiException('PAYLOAD_TOO_LARGE');
    } else if (
      (role !== 'builder' && role !== 'admin') ||
      upload.bytes.byteLength > PROPERTY_FILE_LIMIT
    ) {
      throw new ApiException(
        role === 'builder' || role === 'admin' ? 'PAYLOAD_TOO_LARGE' : 'FORBIDDEN',
      );
    }

    const id = randomUUID();
    const key = `${ownerId}/${id}.${inspected.extension}`;
    await this.storage.put({ key, bytes: upload.bytes, contentType: inspected.contentType });
    const url = `/api/v1/media/${id}/content.${inspected.extension}`;
    await this.database.transaction(async (tx) => {
      await tx.insert(mediaAssets).values({
        id,
        ownerId,
        storageKey: key,
        mimeType: inspected.contentType,
        sizeBytes: upload.bytes.byteLength,
        checksum: createHash('sha256').update(upload.bytes).digest('hex'),
      });
      await tx.insert(propertyMedia).values({
        id,
        assetId: id,
        propertyId: null,
        ownerId,
        url: key,
        kind: inspected.kind,
        uploadStatus: 'uploaded',
      });
    });
    return {
      mediaId: id,
      url,
      kind: inspected.kind,
      contentType: inspected.contentType,
      sizeBytes: upload.bytes.byteLength,
      uploadStatus: 'uploaded' as const,
    };
  }

  async content(
    id: string,
    extension: string,
    principal?: Principal,
  ): Promise<{ bytes: Buffer; contentType: string }> {
    const contentType = MIME_BY_EXTENSION[extension];
    if (!contentType) throw new ApiException('NOT_FOUND');
    if (principal) {
      const [owned] = await this.database.db
        .select()
        .from(propertyMedia)
        .where(
          and(
            eq(propertyMedia.id, id),
            ...(principal.role === 'admin' ? [] : [eq(propertyMedia.ownerId, principal.id)]),
            eq(propertyMedia.uploadStatus, 'uploaded'),
          ),
        )
        .limit(1);
      if (owned && owned.url.endsWith(`.${extension}`))
        return { bytes: await this.storage.read(owned.url), contentType };
    }
    const [row] = await this.database.db
      .select({ media: propertyMedia })
      .from(propertyMedia)
      .innerJoin(users, and(eq(users.photoMediaId, propertyMedia.id), isNull(users.deletedAt)))
      .where(
        and(
          eq(propertyMedia.id, id),
          eq(users.id, propertyMedia.ownerId),
          eq(propertyMedia.uploadStatus, 'uploaded'),
        ),
      );
    if (row && row.media.url.endsWith(`.${extension}`))
      return { bytes: await this.storage.read(row.media.url), contentType };

    const [listingMedia] = await this.database.db
      .select({
        media: propertyMedia,
        ownerId: properties.ownerId,
        status: properties.status,
        expiresAt: properties.publicationExpiresAt,
        deletedAt: properties.deletedAt,
      })
      .from(propertyMedia)
      .innerJoin(properties, eq(propertyMedia.propertyId, properties.id))
      .innerJoin(users, eq(users.id, properties.ownerId))
      .where(
        and(
          eq(propertyMedia.id, id),
          eq(propertyMedia.uploadStatus, 'uploaded'),
          isNull(users.deletedAt),
        ),
      );
    if (!listingMedia || !listingMedia.media.url.endsWith(`.${extension}`))
      throw new ApiException('NOT_FOUND');
    const isPublic =
      listingMedia.status === 'available' &&
      listingMedia.deletedAt === null &&
      (!listingMedia.expiresAt || listingMedia.expiresAt.getTime() > Date.now());
    const isPrivileged = principal?.role === 'admin' || principal?.id === listingMedia.ownerId;
    if (!isPublic && !isPrivileged) throw new ApiException('NOT_FOUND');
    return { bytes: await this.storage.read(listingMedia.media.url), contentType };
  }

  async metadata(
    ownerId: string,
    id: string,
    input: { altText?: string; caption?: string; category?: string; rightsConfirmed?: boolean },
  ) {
    return this.database.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(propertyMedia)
        .where(and(eq(propertyMedia.id, id), eq(propertyMedia.ownerId, ownerId)))
        .for('update');
      if (!row) throw new ApiException('NOT_FOUND');
      if (row.propertyId && input.rightsConfirmed === false) throw new ApiException('CONFLICT');
      const { rightsConfirmed, ...metadata } = input;
      if (
        row.propertyId &&
        Object.entries(metadata).some(
          ([key, value]) => row[key as 'altText' | 'caption' | 'category'] !== value,
        )
      )
        throw new ApiException('CONFLICT');
      if (Object.keys(metadata).length)
        await tx.update(propertyMedia).set(metadata).where(eq(propertyMedia.id, id));
      if (row.assetId && rightsConfirmed !== undefined)
        await tx
          .update(mediaAssets)
          .set({ rightsConfirmed })
          .where(and(eq(mediaAssets.id, row.assetId), eq(mediaAssets.ownerId, ownerId)));
      return { id, ...metadata, rightsConfirmed: rightsConfirmed ?? false };
    });
  }
}
