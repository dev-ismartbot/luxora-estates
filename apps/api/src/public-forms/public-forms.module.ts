import { Module } from '@nestjs/common';
import { PublicFormsController } from './public-forms.controller.js';
import { PublicFormsService } from './public-forms.service.js';
import { PublicWriteRateGuard } from './public-write-rate.guard.js';
import { NewsletterService } from './newsletter.service.js';

@Module({
  controllers: [PublicFormsController],
  providers: [PublicFormsService, PublicWriteRateGuard, NewsletterService],
})
export class PublicFormsModule {}
