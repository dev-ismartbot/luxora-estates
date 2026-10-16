ALTER TABLE "payment_orders" ADD COLUMN "provider_order_id" text;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN "provider_receipt" text;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN "idempotency_payload_hash" text;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_orders_provider_order_unique" ON "payment_orders" USING btree ("provider_order_id") WHERE "payment_orders"."provider_order_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_orders_user_idempotency_unique" ON "payment_orders" USING btree ("user_id","idempotency_key") WHERE "payment_orders"."idempotency_key" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_orders_provider_receipt_unique" ON "payment_orders" USING btree ("provider_receipt") WHERE "payment_orders"."provider_receipt" is not null;