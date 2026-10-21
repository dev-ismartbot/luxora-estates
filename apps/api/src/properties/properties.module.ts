import { Module } from '@nestjs/common';
import { PropertiesController } from './properties.controller.js';
import { PropertiesService } from './properties.service.js';
import { ExchangeRatesService } from './exchange-rates.service.js';
import { SubscriptionModule } from '../subscription/subscription.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';

@Module({
  imports: [SubscriptionModule, InventoryModule],
  controllers: [PropertiesController],
  providers: [PropertiesService, ExchangeRatesService],
  exports: [PropertiesService],
})
export class PropertiesModule {}
