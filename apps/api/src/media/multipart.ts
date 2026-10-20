import Busboy from 'busboy';
import type { ApiRequest } from '../http/request.js';
import { ApiException } from '../http/api-exception.js';

export const PROFILE_PHOTO_LIMIT = 5 * 1024 * 1024;
export const PROPERTY_FILE_LIMIT = 30 * 1024 * 1024;
const MULTIPART_OVERHEAD_LIMIT = 64 * 1024;

export type ParsedUpload = { purpose: 'profile-photo' | 'property-media'; bytes: Buffer };

export async function parseUpload(request: ApiRequest): Promise<ParsedUpload> {
  const contentType = request.headers['content-type'];
  if (typeof contentType !== 'string' || !/^multipart\/form-data\s*;/i.test(contentType))
    throw new ApiException('UNSUPPORTED_MEDIA_TYPE');
  const declared = Number(request.headers['content-length']);
  if (Number.isFinite(declared) && declared > PROPERTY_FILE_LIMIT + MULTIPART_OVERHEAD_LIMIT)
    throw new ApiException('PAYLOAD_TOO_LARGE');

  return await new Promise<ParsedUpload>((resolve, reject) => {
    let purpose: string | undefined;
    let fieldCount = 0;
    let fileCount = 0;
    let file: Buffer | undefined;
    let failed = false;
    let parserClosed = false;
    let fileEnded = true;
    const parser = Busboy({
      headers: request.headers,
      limits: {
        files: 2,
        fields: 2,
        parts: 3,
        fieldNameSize: 32,
        fieldSize: 32,
        fileSize: PROPERTY_FILE_LIMIT + 1,
      },
    });
    const fail = (error: ApiException) => {
      if (failed) return;
      failed = true;
      reject(error);
    };
    const finish = () => {
      if (failed || !parserClosed || !fileEnded) return;
      if (!purpose || fieldCount !== 1 || fileCount !== 1 || !file?.length) {
        return fail(new ApiException('BAD_REQUEST'));
      }
      resolve({ purpose: purpose as 'profile-photo' | 'property-media', bytes: file });
    };
    parser.on('field', (name, value, info) => {
      fieldCount += 1;
      if (
        name !== 'purpose' ||
        fieldCount !== 1 ||
        info.valueTruncated ||
        (value !== 'profile-photo' && value !== 'property-media')
      ) {
        fail(new ApiException('BAD_REQUEST'));
      } else purpose = value as 'profile-photo' | 'property-media';
    });
    parser.on('file', (name, stream) => {
      fileCount += 1;
      fileEnded = false;
      if (name !== 'file' || fileCount !== 1) fail(new ApiException('BAD_REQUEST'));
      const chunks: Buffer[] = [];
      let size = 0;
      stream.on('limit', () => fail(new ApiException('PAYLOAD_TOO_LARGE')));
      stream.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size <= PROPERTY_FILE_LIMIT) chunks.push(Buffer.from(chunk));
      });
      stream.on('end', () => {
        if (size <= PROPERTY_FILE_LIMIT) file = Buffer.concat(chunks, size);
        fileEnded = true;
        finish();
      });
    });
    parser.on('filesLimit', () => fail(new ApiException('BAD_REQUEST')));
    parser.on('fieldsLimit', () => fail(new ApiException('BAD_REQUEST')));
    parser.on('partsLimit', () => fail(new ApiException('BAD_REQUEST')));
    parser.on('error', () => fail(new ApiException('BAD_REQUEST')));
    parser.on('close', () => {
      parserClosed = true;
      finish();
    });
    request.on('aborted', () => fail(new ApiException('BAD_REQUEST')));
    request.pipe(parser);
  });
}

export function inspectMedia(bytes: Buffer): {
  kind: 'image' | 'video';
  contentType: string;
  extension: string;
} {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { kind: 'image', contentType: 'image/jpeg', extension: 'jpg' };
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return { kind: 'image', contentType: 'image/png', extension: 'png' };
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
    return { kind: 'image', contentType: 'image/webp', extension: 'webp' };
  if (bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp')
    return { kind: 'video', contentType: 'video/mp4', extension: 'mp4' };
  if (bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])))
    return { kind: 'video', contentType: 'video/webm', extension: 'webm' };
  throw new ApiException('UNSUPPORTED_MEDIA_TYPE');
}
