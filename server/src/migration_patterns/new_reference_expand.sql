ALTER TABLE example.rides
    ADD COLUMN driver_id BIGINT CONSTRAINT rides_driver_id_fkey REFERENCES example.members ON DELETE SET NULL;

CREATE INDEX rides_driver_id ON example.rides (driver_id);
