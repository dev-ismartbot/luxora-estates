import { Module } from '@nestjs/common';
import { PropertiesController } from './properties.controller.js';
import { PropertiesService } from './properties.service.js';
import { ExchangeRatesService } from './exchange-rates.service.js';
import { SubscriptionModule } from '../subscription/subscription.module.js';

@Module({
  imports: [SubscriptionModule],
  controllers: [PropertiesController],
  providers: [PropertiesService, ExchangeRatesService],
  exports: [PropertiesService],
})
export class PropertiesModule {}
