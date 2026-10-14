CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"property_id" uuid NOT NULL,
	"visit_type" text,
	"date" date NOT NULL,
	"time" time,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"notes" text,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "appointments_email_normalized" CHECK ("appointments"."email" is null or "appointments"."email" = lower(btrim("appointments"."email"))),
	CONSTRAINT "appointments_phone_normalized" CHECK ("appointments"."phone" ~ '^[+]?[0-9]+$')
);
--> statement-breakpoint
CREATE TABLE "enquiries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"property_id" uuid NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text NOT NULL,
	"preferred_date" date NOT NULL,
	"message" text,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "enquiries_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "enquiries_email_normalized" CHECK ("enquiries"."email" = lower(btrim("enquiries"."email"))),
	CONSTRAINT "enquiries_phone_normalized" CHECK ("enquiries"."phone" ~ '^[+]?[0-9]+$')
);
--> statement-breakpoint
CREATE TABLE "newsletter_subscriptions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "newsletter_subscriptions_email_unique" UNIQUE("email"),
	CONSTRAINT "newsletter_subscriptions_idempotency_key_unique" UNIQUE("idempotency_key"),
	CONSTRAINT "newsletter_subscriptions_email_normalized" CHECK ("newsletter_subscriptions"."email" = lower(btrim("newsletter_subscriptions"."email")))
);
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointments_property_id_idx" ON "appointments" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "enquiries_property_id_idx" ON "enquiries" USING btree ("property_id");