ALTER TABLE gatherings ADD COLUMN places TEXT[];

UPDATE gatherings SET places = ARRAY[location];

ALTER TABLE gatherings
    ALTER COLUMN places SET NOT NULL,
    ADD CONSTRAINT gatherings_at_least_one_place CHECK (cardinality(places) >= 1),
    DROP COLUMN location;
