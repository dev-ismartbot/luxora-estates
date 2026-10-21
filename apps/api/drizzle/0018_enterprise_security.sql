-- Nest owns these tables. Browser Supabase Data API roles have no direct access.
DO $$ DECLARE item text; role_name text; BEGIN
 FOREACH item IN ARRAY ARRAY['users','refresh_sessions','auth_flows','oauth_identities','properties','property_media','subscription_plans','payment_orders','verified_payment_events','favorites','property_edit_requests','property_deletion_requests','system_settings','entitlement_history','enquiries','appointments','newsletter_subscriptions','public_form_idempotency','chat_filter_state','organizations','organization_memberships','organization_offices','developments','buildings','unit_types','real_assets','listing_drafts','listing_revisions','listing_status_events','media_assets','audit_events'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',item);
  EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC',item);
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
   IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN EXECUTE format('REVOKE ALL ON TABLE %I FROM %I',item,role_name); END IF;
  END LOOP;
 END LOOP;
END $$;
--> statement-breakpoint
CREATE INDEX properties_public_location_search ON properties(lower(country),lower(city),property_type,created_at DESC,id) WHERE deleted_at IS NULL AND status='available';
--> statement-breakpoint
CREATE INDEX properties_public_coordinates ON properties(latitude,longitude) WHERE deleted_at IS NULL AND status='available';
--> statement-breakpoint
CREATE INDEX properties_features_gin ON properties USING gin(features);
--> statement-breakpoint
CREATE UNIQUE INDEX properties_one_live_offer_per_asset ON properties(asset_id) WHERE asset_id IS NOT NULL AND deleted_at IS NULL AND status IN ('pending','available','under_offer','deletion_pending');
--> statement-breakpoint
CREATE FUNCTION luxora_inventory_scope_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF TG_TABLE_NAME='real_assets' THEN
  IF NEW.development_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM developments WHERE id=NEW.development_id AND organization_id=NEW.organization_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Asset development scope mismatch' USING ERRCODE='23514';END IF;
  IF NEW.building_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM buildings WHERE id=NEW.building_id AND development_id=NEW.development_id) THEN RAISE EXCEPTION 'Asset building scope mismatch' USING ERRCODE='23514';END IF;
  IF NEW.unit_type_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM unit_types WHERE id=NEW.unit_type_id AND development_id=NEW.development_id) THEN RAISE EXCEPTION 'Asset configuration scope mismatch' USING ERRCODE='23514';END IF;
 ELSE
  IF NEW.asset_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM real_assets WHERE id=NEW.asset_id AND organization_id=NEW.organization_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Listing asset scope mismatch' USING ERRCODE='23514';END IF;
  IF NEW.development_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM developments WHERE id=NEW.development_id AND organization_id=NEW.organization_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Listing development scope mismatch' USING ERRCODE='23514';END IF;
 END IF;RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER real_assets_scope_guard BEFORE INSERT OR UPDATE OF organization_id,development_id,building_id,unit_type_id ON real_assets FOR EACH ROW EXECUTE FUNCTION luxora_inventory_scope_guard();
--> statement-breakpoint
CREATE TRIGGER properties_scope_guard BEFORE INSERT OR UPDATE OF organization_id,asset_id,development_id ON properties FOR EACH ROW EXECUTE FUNCTION luxora_inventory_scope_guard();
--> statement-breakpoint
CREATE FUNCTION luxora_immutable_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Business history is append only' USING ERRCODE='23514'; END $$;
--> statement-breakpoint
CREATE TRIGGER listing_revisions_immutable BEFORE UPDATE OR DELETE ON listing_revisions FOR EACH ROW EXECUTE FUNCTION luxora_immutable_event();
--> statement-breakpoint
CREATE TRIGGER listing_status_events_immutable BEFORE UPDATE OR DELETE ON listing_status_events FOR EACH ROW EXECUTE FUNCTION luxora_immutable_event();
--> statement-breakpoint
CREATE TRIGGER audit_events_immutable BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION luxora_immutable_event();
