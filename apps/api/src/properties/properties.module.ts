import { Module } from '@nestjs/common';
import { PropertiesController } from './properties.controller.js';
import { PropertiesService } from './properties.service.js';
import { ExchangeRatesService } from './exchange-rates.service.js';

@Module({
  controllers: [PropertiesController],
  providers: [PropertiesService, ExchangeRatesService],
  exports: [PropertiesService],
})
export class PropertiesModule {}
