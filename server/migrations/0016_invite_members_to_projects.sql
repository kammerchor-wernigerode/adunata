CREATE TABLE project_mail_gatherings (
    project_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    gathering_id BIGINT NOT NULL REFERENCES gatherings (id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, member_id, gathering_id),
    FOREIGN KEY (project_id, member_id) REFERENCES project_links (project_id, member_id) ON DELETE CASCADE
);

CREATE INDEX project_mail_gatherings_gathering_id ON project_mail_gatherings (gathering_id);

ALTER TABLE mail_outbox ADD COLUMN project_id BIGINT REFERENCES projects (id) ON DELETE CASCADE;

CREATE INDEX mail_outbox_project_member ON mail_outbox (project_id, member_id, id) WHERE project_id IS NOT NULL;
