CREATE TABLE configuration.schema_compatibility (
    only_row BOOLEAN PRIMARY KEY DEFAULT true CHECK (only_row),
    oldest_version BIGINT NOT NULL
);

INSERT INTO configuration.schema_compatibility (oldest_version) VALUES (27);
