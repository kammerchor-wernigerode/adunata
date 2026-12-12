CREATE TABLE project_links (
    project_id BIGINT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    member_id BIGINT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    secret_hash BYTEA UNIQUE,
    asked BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id, member_id)
);

CREATE INDEX project_links_member_id ON project_links (member_id);

CREATE TABLE asked_declines (
    project_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    gathering_id BIGINT NOT NULL REFERENCES gatherings (id) ON DELETE CASCADE,
    comment TEXT CHECK (char_length(comment) <= 2000),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id, member_id, gathering_id),
    FOREIGN KEY (project_id, member_id) REFERENCES project_links (project_id, member_id) ON DELETE CASCADE
);

CREATE INDEX asked_declines_gathering_id ON asked_declines (gathering_id);
