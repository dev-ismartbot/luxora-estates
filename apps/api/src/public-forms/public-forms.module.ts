import { Module } from '@nestjs/common';
import { PublicFormsController } from './public-forms.controller.js';
import { PublicFormsService } from './public-forms.service.js';
import { PublicWriteRateGuard } from './public-write-rate.guard.js';

@Module({
  controllers: [PublicFormsController],
  providers: [PublicFormsService, PublicWriteRateGuard],
})
export class PublicFormsModule {}
