CREATE TABLE "rate_limit_buckets" (
	"key" text PRIMARY KEY NOT NULL,
	"namespace" text NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "rate_limit_count_positive" CHECK ("rate_limit_buckets"."count">0)
);
--> statement-breakpoint
CREATE INDEX "rate_limit_expiry_idx" ON "rate_limit_buckets" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "rate_limit_namespace_idx" ON "rate_limit_buckets" USING btree ("namespace");
--> statement-breakpoint
ALTER TABLE rate_limit_buckets ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON rate_limit_buckets FROM PUBLIC;
--> statement-breakpoint
DO $$ DECLARE role_name text;BEGIN FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN EXECUTE format('REVOKE ALL ON rate_limit_buckets FROM %I',role_name);END IF;END LOOP;END $$;
