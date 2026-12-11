CREATE TABLE gathering_projects (
    gathering_id BIGINT NOT NULL REFERENCES gatherings (id) ON DELETE CASCADE,
    project_id BIGINT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    PRIMARY KEY (gathering_id, project_id)
);

CREATE INDEX gathering_projects_project_id ON gathering_projects (project_id);
