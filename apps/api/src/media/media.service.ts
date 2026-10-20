import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import { properties, propertyMedia, users } from '../db/schema.js';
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
    await this.database.db.insert(propertyMedia).values({
      id,
      propertyId: null,
      ownerId,
      url: key,
      kind: inspected.kind,
      uploadStatus: 'uploaded',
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
        deletedAt: properties.deletedAt,
      })
      .from(propertyMedia)
      .innerJoin(properties, eq(propertyMedia.propertyId, properties.id))
      .where(and(eq(propertyMedia.id, id), eq(propertyMedia.uploadStatus, 'uploaded')));
    if (!listingMedia || !listingMedia.media.url.endsWith(`.${extension}`))
      throw new ApiException('NOT_FOUND');
    const isPublic = listingMedia.status === 'available' && listingMedia.deletedAt === null;
    const isPrivileged = principal?.role === 'admin' || principal?.id === listingMedia.ownerId;
    if (!isPublic && !isPrivileged) throw new ApiException('NOT_FOUND');
    return { bytes: await this.storage.read(listingMedia.media.url), contentType };
  }
}
