import { UploadedMediaSchema } from '@luxora/contracts';
import { apiBase } from './api-config';
import { auth } from '../components/auth-provider';

export async function uploadMedia(
  file: File,
  purpose: 'property-media' | 'profile-photo',
  progress: (percent: number) => void,
  signal?: AbortSignal,
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = auth.getSnapshot()?.accessToken;
    if (!token) throw new Error('Sign in before uploading files.');
    const result = await new Promise<{ status: number; body: unknown }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const abort = () => xhr.abort();
      if (signal?.aborted) return reject(new Error('Upload cancelled.'));
      xhr.open('POST', `${apiBase}/media/upload`);
      xhr.timeout = 120_000;
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) progress(Math.round((event.loaded / event.total) * 100));
      };
      signal?.addEventListener('abort', abort, { once: true });
      xhr.onloadend = () => signal?.removeEventListener('abort', abort);
      xhr.onerror = () => reject(new Error('Upload connection failed. Retry this file.'));
      xhr.ontimeout = () => reject(new Error('Upload timed out. Retry this file.'));
      xhr.onabort = () => reject(new Error('Upload cancelled.'));
      xhr.onload = () => {
        let body: unknown;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          body = null;
        }
        resolve({ status: xhr.status, body });
      };
      const form = new FormData();
      form.set('purpose', purpose);
      form.set('file', file);
      xhr.send(form);
    });
    if (result.status === 401 && attempt === 0) {
      await auth.refresh();
      continue;
    }
    const body = result.body as { data?: unknown; error?: { message?: string } } | null;
    if (result.status < 200 || result.status >= 300)
      throw new Error(body?.error?.message ?? 'The file could not be uploaded.');
    return UploadedMediaSchema.parse(body?.data);
  }
  throw new Error('Sign in again to upload files.');
}
