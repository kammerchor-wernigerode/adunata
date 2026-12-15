CREATE TABLE project_link_old_links (
    project_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    gathering_id BIGINT NOT NULL REFERENCES gatherings (id) ON DELETE CASCADE,
    secret_hash BYTEA NOT NULL UNIQUE,
    link_hash BYTEA NOT NULL,
    PRIMARY KEY (project_id, member_id, gathering_id),
    FOREIGN KEY (project_id, member_id) REFERENCES project_links (project_id, member_id) ON DELETE CASCADE
);

CREATE INDEX project_link_old_links_gathering_id ON project_link_old_links (gathering_id);
