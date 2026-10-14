ALTER TABLE "properties" ADD COLUMN "latitude" numeric(9, 6);--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "longitude" numeric(9, 6);--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "features" jsonb;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "price_mode" text;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "price_currency" text;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "price_amount" numeric;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "price_minimum" numeric;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "price_maximum" numeric;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "legacy_price_text" text;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_coordinates_pair" CHECK (("properties"."latitude" is null) = ("properties"."longitude" is null));--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_latitude_range" CHECK ("properties"."latitude" between -90 and 90);--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_longitude_range" CHECK ("properties"."longitude" between -180 and 180);--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_features_strings" CHECK ("properties"."features" is null or (jsonb_typeof("properties"."features") = 'array' and not jsonb_path_exists("properties"."features", '$[*] ? (@.type() != "string")')));--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_price_shape" CHECK (coalesce((
    ("properties"."price_mode" is null and "properties"."price_currency" is null and "properties"."price_amount" is null and "properties"."price_minimum" is null and "properties"."price_maximum" is null)
    or ("properties"."price_mode" in ('fixed', 'starting') and "properties"."price_currency" in ('INR', 'USD', 'EUR', 'GBP', 'AED') and "properties"."price_amount" is not null and "properties"."price_minimum" is null and "properties"."price_maximum" is null)
    or ("properties"."price_mode" = 'range' and "properties"."price_currency" in ('INR', 'USD', 'EUR', 'GBP', 'AED') and "properties"."price_amount" is null and "properties"."price_minimum" is not null and "properties"."price_maximum" is not null)
    or ("properties"."price_mode" = 'contact' and "properties"."price_currency" in ('INR', 'USD', 'EUR', 'GBP', 'AED') and "properties"."price_amount" is null and "properties"."price_minimum" is null and "properties"."price_maximum" is null)
  ), false));--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_price_amount_valid" CHECK ("properties"."price_amount" is null or ("properties"."price_amount" > 0 and "properties"."price_amount" = round("properties"."price_amount", 2)));--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_price_minimum_valid" CHECK ("properties"."price_minimum" is null or ("properties"."price_minimum" > 0 and "properties"."price_minimum" = round("properties"."price_minimum", 2)));--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_price_maximum_valid" CHECK ("properties"."price_maximum" is null or ("properties"."price_maximum" > 0 and "properties"."price_maximum" = round("properties"."price_maximum", 2)));--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_price_range_order" CHECK ("properties"."price_minimum" is null or "properties"."price_maximum" is null or "properties"."price_maximum" >= "properties"."price_minimum");