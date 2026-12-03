CREATE TABLE sections (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT sections_position_unique UNIQUE (position) DEFERRABLE INITIALLY DEFERRED
);

CREATE UNIQUE INDEX sections_name_ignoring_case ON sections (lower(name));
