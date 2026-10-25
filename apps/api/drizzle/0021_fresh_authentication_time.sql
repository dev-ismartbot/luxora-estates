ALTER TABLE "refresh_sessions" ADD COLUMN "authenticated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
UPDATE refresh_sessions SET authenticated_at=created_at;
