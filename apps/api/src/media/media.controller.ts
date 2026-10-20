import { Controller, Get, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { UploadedMediaSchema } from '@luxora/contracts';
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
    response.end(asset.bytes);
  }
}
