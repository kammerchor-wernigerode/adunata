ALTER TABLE planning.gatherings
    DROP CONSTRAINT gatherings_at_least_one_place;

UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 31);
