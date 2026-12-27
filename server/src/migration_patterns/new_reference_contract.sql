ALTER TABLE example.rides
    DROP CONSTRAINT rides_driver_id_fkey,
    ADD CONSTRAINT rides_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES example.members;
