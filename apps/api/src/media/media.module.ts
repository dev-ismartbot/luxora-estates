import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { MediaStorage } from './storage.js';
import { AuthRateGuard } from '../auth/auth-rate.guard.js';

@Module({ controllers: [MediaController], providers: [MediaService, MediaStorage, AuthRateGuard] })
export class MediaModule {}
