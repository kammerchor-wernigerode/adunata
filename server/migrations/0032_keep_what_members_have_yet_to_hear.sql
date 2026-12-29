CREATE TABLE participation.heard_schedules (
    gathering_id BIGINT NOT NULL REFERENCES planning.gatherings (id),
    member_id BIGINT NOT NULL REFERENCES roster.members (id),
    first_day DATE NOT NULL,
    last_day DATE NOT NULL,
    start_time TIME,
    start_zone TEXT,
    end_time TIME,
    end_zone TEXT,
    places TEXT[] NOT NULL,
    mail_waits BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY (gathering_id, member_id),
    CONSTRAINT heard_schedules_times_all_or_none CHECK (num_nonnulls(start_time, start_zone, end_time, end_zone) IN (0, 4))
);

CREATE INDEX heard_schedules_member_id ON participation.heard_schedules (member_id);

CREATE TABLE participation.waiting_change_mails (
    gathering_id BIGINT PRIMARY KEY REFERENCES planning.gatherings (id),
    due_at TIMESTAMPTZ NOT NULL
);

UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 32);
