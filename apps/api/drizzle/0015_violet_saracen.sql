CREATE TABLE "public_form_idempotency" (
	"id" uuid PRIMARY KEY NOT NULL,
	"form_type" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"payload_hash" text NOT NULL,
	"response_id" uuid NOT NULL,
	"response_status" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "public_form_idempotency_type_key_unique" UNIQUE("form_type","idempotency_key"),
	CONSTRAINT "public_form_idempotency_form_type" CHECK ("public_form_idempotency"."form_type" in ('enquiry', 'appointment', 'newsletter')),
	CONSTRAINT "public_form_idempotency_hash" CHECK ("public_form_idempotency"."payload_hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "public_form_idempotency_status" CHECK ("public_form_idempotency"."response_status" in (200, 201))
);
