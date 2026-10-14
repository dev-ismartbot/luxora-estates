CREATE TABLE "entitlement_history" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"source_order_id" uuid NOT NULL,
	"source_event_id" uuid NOT NULL,
	"source_event_successful" boolean NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"status" text NOT NULL,
	CONSTRAINT "entitlement_history_source_event_unique" UNIQUE("source_event_id"),
	CONSTRAINT "entitlement_history_success_required" CHECK ("entitlement_history"."source_event_successful" = true)
);
--> statement-breakpoint
CREATE TABLE "payment_orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"plan_snapshot" jsonb NOT NULL,
	"charged_amount" numeric NOT NULL,
	"charged_currency" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "payment_orders_id_user_plan_unique" UNIQUE("id","user_id","plan_id"),
	CONSTRAINT "payment_orders_positive_charge" CHECK ("payment_orders"."charged_amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "verified_payment_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"order_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"provider_event_id" text NOT NULL,
	"provider_payment_id" text NOT NULL,
	"event_type" text NOT NULL,
	"successful" boolean NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"verified_at" timestamp with time zone NOT NULL,
	CONSTRAINT "verified_payment_events_provider_event_unique" UNIQUE("provider","provider_event_id"),
	CONSTRAINT "verified_payment_events_id_order_successful_unique" UNIQUE("id","order_id","successful")
);
--> statement-breakpoint
ALTER TABLE "subscription_plans" ADD COLUMN "currency" text NOT NULL;--> statement-breakpoint
ALTER TABLE "entitlement_history" ADD CONSTRAINT "entitlement_history_verified_success_fk" FOREIGN KEY ("source_event_id","source_order_id","source_event_successful") REFERENCES "public"."verified_payment_events"("id","order_id","successful") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entitlement_history" ADD CONSTRAINT "entitlement_history_order_owner_plan_fk" FOREIGN KEY ("source_order_id","user_id","plan_id") REFERENCES "public"."payment_orders"("id","user_id","plan_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verified_payment_events" ADD CONSTRAINT "verified_payment_events_order_id_payment_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."payment_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entitlement_history_user_id_idx" ON "entitlement_history" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "entitlement_history_plan_id_idx" ON "entitlement_history" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "entitlement_history_source_order_id_idx" ON "entitlement_history" USING btree ("source_order_id");--> statement-breakpoint
CREATE INDEX "payment_orders_user_id_idx" ON "payment_orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "payment_orders_plan_id_idx" ON "payment_orders" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "verified_payment_events_order_id_idx" ON "verified_payment_events" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "verified_payment_events_provider_payment_idx" ON "verified_payment_events" USING btree ("provider","provider_payment_id");
--> statement-breakpoint
CREATE FUNCTION payment_orders_preserve_terms() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.user_id IS DISTINCT FROM NEW.user_id
    OR OLD.plan_id IS DISTINCT FROM NEW.plan_id
    OR OLD.plan_snapshot IS DISTINCT FROM NEW.plan_snapshot
    OR OLD.charged_amount IS DISTINCT FROM NEW.charged_amount
    OR OLD.charged_currency IS DISTINCT FROM NEW.charged_currency THEN
    RAISE EXCEPTION 'Payment order terms are immutable';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER payment_orders_preserve_terms_before_update
BEFORE UPDATE ON payment_orders
FOR EACH ROW EXECUTE FUNCTION payment_orders_preserve_terms();
