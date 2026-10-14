CREATE TABLE "property_deletion_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"requester_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"prior_state" jsonb NOT NULL,
	"reason" text,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "property_edit_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"requester_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"prior_state" jsonb NOT NULL,
	"proposed_state" jsonb NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "property_deletion_requests" ADD CONSTRAINT "property_deletion_requests_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_deletion_requests" ADD CONSTRAINT "property_deletion_requests_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_edit_requests" ADD CONSTRAINT "property_edit_requests_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_edit_requests" ADD CONSTRAINT "property_edit_requests_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "property_deletion_requests_property_id_idx" ON "property_deletion_requests" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "property_deletion_requests_requester_id_idx" ON "property_deletion_requests" USING btree ("requester_id");--> statement-breakpoint
CREATE INDEX "property_edit_requests_property_id_idx" ON "property_edit_requests" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "property_edit_requests_requester_id_idx" ON "property_edit_requests" USING btree ("requester_id");