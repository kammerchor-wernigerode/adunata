ALTER TABLE planning.gatherings
    ADD COLUMN days_probable BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN places_probable BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE participation.heard_schedules
    ADD COLUMN days_probable BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN places_probable BOOLEAN NOT NULL DEFAULT false;

UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 33);
