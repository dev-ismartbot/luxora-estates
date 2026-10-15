ALTER TABLE "users" ADD COLUMN "photo_media_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "specializations" jsonb DEFAULT '[]'::jsonb NOT NULL;