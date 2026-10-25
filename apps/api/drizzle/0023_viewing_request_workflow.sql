ALTER TABLE "enquiries"
  ADD COLUMN "status" text NOT NULL DEFAULT 'to_contact',
  ADD COLUMN "status_updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  ADD CONSTRAINT "enquiries_status_valid"
    CHECK ("status" IN ('to_contact', 'contacted', 'finished'));

CREATE INDEX "enquiries_status_idx" ON "enquiries" USING btree ("status");

ALTER TABLE "appointments"
  ADD COLUMN "status" text NOT NULL DEFAULT 'to_contact',
  ADD COLUMN "status_updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  ADD CONSTRAINT "appointments_status_valid"
    CHECK ("status" IN ('to_contact', 'contacted', 'finished'));

CREATE INDEX "appointments_status_idx" ON "appointments" USING btree ("status");
