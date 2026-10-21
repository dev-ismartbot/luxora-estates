import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Patch,
  Param,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { UploadedMediaSchema, MediaMetadataSchema, z } from '@luxora/contracts';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import type { ApiRequest } from '../http/request.js';
import { ManualResponse, Serialize } from '../http/response.interceptor.js';
import { OptionalAuthentication, Roles } from '../security/authorization.js';
import { ApiException } from '../http/api-exception.js';
import { AuthRateGuard } from '../auth/auth-rate.guard.js';
import { MediaService } from './media.service.js';
import { parseUpload } from './multipart.js';

@Controller('media')
export class MediaController {
  constructor(@Inject(MediaService) private readonly media: MediaService) {}
  @Patch(':id/metadata')
  @Roles('individual', 'builder', 'admin')
  @Serialize(z.unknown())
  metadata(
    @Req() request: ApiRequest,
    @Param('id', new ZodValidationPipe(z.uuid())) id: string,
    @Body(new ZodValidationPipe(MediaMetadataSchema)) input: z.infer<typeof MediaMetadataSchema>,
  ) {
    return this.media.metadata(request.principal!.id, id, input);
  }

  @Post('upload')
  @Roles('individual', 'builder', 'admin')
  @UseGuards(AuthRateGuard)
  @Serialize(UploadedMediaSchema)
  async upload(@Req() request: ApiRequest) {
    request.upload = await parseUpload(request);
    if (!request.principal) throw new ApiException('UNAUTHENTICATED');
    return this.media.upload(request.principal.id, request.principal.role, request.upload);
  }

  @Get(':id/content.:extension')
  @OptionalAuthentication()
  @ManualResponse()
  async content(@Req() request: ApiRequest, @Res() response: ServerResponse) {
    const id = request.params.id;
    const extension = request.params.extension;
    if (!id || !extension) throw new ApiException('NOT_FOUND');
    const asset = await this.media.content(id, extension, request.principal);
    response.statusCode = 200;
    response.setHeader('Content-Type', asset.contentType);
    response.setHeader('Content-Length', asset.bytes.byteLength);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Accept-Ranges', 'bytes');
    if (request.headers.range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
      const length = asset.bytes.byteLength;
      const start = match?.[1]
        ? Number(match[1])
        : match?.[2]
          ? Math.max(0, length - Number(match[2]))
          : NaN;
      const end = match?.[1] && match[2] ? Math.min(length - 1, Number(match[2])) : length - 1;
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start >= length ||
        end < start
      ) {
        response.statusCode = 416;
        response.setHeader('Content-Range', `bytes */${length}`);
        response.removeHeader('Content-Length');
        response.end();
        return;
      }
      response.statusCode = 206;
      response.setHeader('Content-Range', `bytes ${start}-${end}/${length}`);
      response.setHeader('Content-Length', end - start + 1);
      response.end(asset.bytes.subarray(start, end + 1));
      return;
    }
    response.end(asset.bytes);
  }
}
