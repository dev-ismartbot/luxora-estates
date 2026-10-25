CREATE TABLE location_cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  geonames_id integer NOT NULL UNIQUE,
  name text NOT NULL,
  region text NOT NULL,
  region_code text NOT NULL,
  country text NOT NULL,
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  latitude numeric(9,6) NOT NULL,
  longitude numeric(9,6) NOT NULL,
  population integer NOT NULL DEFAULT 0
);
CREATE INDEX location_cities_country_idx ON location_cities(country_code);
CREATE TABLE location_aliases (
  city_id uuid NOT NULL REFERENCES location_cities(id),
  normalized_name text NOT NULL,
  CONSTRAINT location_aliases_city_name_unique UNIQUE(city_id, normalized_name)
);
CREATE INDEX location_aliases_name_idx ON location_aliases(normalized_name text_pattern_ops);
ALTER TABLE properties ADD COLUMN city_id uuid REFERENCES location_cities(id);
CREATE INDEX properties_city_id_idx ON properties(city_id);
ALTER TABLE location_cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_aliases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON location_cities, location_aliases FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON location_cities, location_aliases FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON location_cities, location_aliases FROM authenticated;
  END IF;
END $$;
