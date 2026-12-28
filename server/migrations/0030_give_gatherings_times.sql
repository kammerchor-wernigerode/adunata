ALTER TABLE planning.gatherings
    ADD COLUMN start_time time,
    ADD COLUMN start_zone text,
    ADD COLUMN end_time time,
    ADD COLUMN end_zone text,
    ADD CONSTRAINT gatherings_times_all_or_none CHECK (num_nonnulls(start_time, start_zone, end_time, end_zone) IN (0, 4));
