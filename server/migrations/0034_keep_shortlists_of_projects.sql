CREATE TABLE participation.shortlists (
    project_id BIGINT NOT NULL REFERENCES planning.projects (id),
    member_id BIGINT NOT NULL REFERENCES roster.members (id),
    PRIMARY KEY (project_id, member_id)
);

CREATE INDEX shortlists_member_id ON participation.shortlists (member_id);

UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 34);
