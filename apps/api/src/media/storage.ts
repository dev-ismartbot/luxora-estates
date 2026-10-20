import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';

export type MediaObject = { key: string; bytes: Buffer; contentType: string };

@Injectable()
export class MediaStorage {
  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {}

  async put(object: MediaObject): Promise<void> {
    const env = this.config.values;
    if (env.MEDIA_STORAGE_DRIVER === 'local') {
      const root = resolve(process.cwd(), env.MEDIA_LOCAL_DIRECTORY);
      const path = this.localPath(root, object.key);
      await mkdir(resolve(path, '..'), { recursive: true });
      await writeFile(path, object.bytes, { flag: 'wx' });
      return;
    }

    const url = this.remoteUrl(object.key);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}`,
          'Content-Type': object.contentType,
          'x-upsert': 'false',
        },
        body: new Uint8Array(object.bytes),
        signal: AbortSignal.timeout(25_000),
      });
      if (!response.ok) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    }
  }

  async read(key: string): Promise<Buffer> {
    const env = this.config.values;
    if (env.MEDIA_STORAGE_DRIVER === 'local') {
      const root = resolve(process.cwd(), env.MEDIA_LOCAL_DIRECTORY);
      try {
        return await readFile(this.localPath(root, key));
      } catch {
        throw new ApiException('NOT_FOUND');
      }
    }
    try {
      const response = await fetch(this.remoteUrl(key), {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY!,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY!}`,
        },
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status === 404) throw new ApiException('NOT_FOUND');
      if (!response.ok) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    }
  }

  private remoteUrl(key: string): string {
    const env = this.config.values;
    const root = env.SUPABASE_URL!.replace(/\/$/, '');
    const bucket = encodeURIComponent(env.SUPABASE_MEDIA_BUCKET!);
    const path = key.split('/').map(encodeURIComponent).join('/');
    return `${root}/storage/v1/object/${bucket}/${path}`;
  }

  private localPath(root: string, key: string): string {
    if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(?:jpg|png|webp|mp4|webm)$/.test(key))
      throw new ApiException('NOT_FOUND');
    const path = resolve(root, key);
    if (!path.startsWith(`${root}${sep}`)) throw new ApiException('NOT_FOUND');
    return path;
  }
}
