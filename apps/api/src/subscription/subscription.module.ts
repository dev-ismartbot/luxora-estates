import { Module } from '@nestjs/common';
import { SubscriptionController } from './subscription.controller.js';
import { SubscriptionService } from './subscription.service.js';
import { PaymentService } from './payment.service.js';
import { PaymentGateway, RazorpayPaymentGateway } from './payment.gateway.js';

@Module({
  controllers: [SubscriptionController],
  providers: [
    SubscriptionService,
    PaymentService,
    { provide: PaymentGateway, useClass: RazorpayPaymentGateway },
  ],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
