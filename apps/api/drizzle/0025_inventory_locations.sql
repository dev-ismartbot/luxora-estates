ALTER TABLE organization_offices ADD COLUMN city_id uuid REFERENCES location_cities(id);
ALTER TABLE developments ADD COLUMN city_id uuid REFERENCES location_cities(id);
ALTER TABLE real_assets ADD COLUMN city_id uuid REFERENCES location_cities(id);
