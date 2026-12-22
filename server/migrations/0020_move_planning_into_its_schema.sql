CREATE SCHEMA planning;

ALTER TABLE gatherings SET SCHEMA planning;
ALTER TABLE projects SET SCHEMA planning;
ALTER TABLE gathering_projects SET SCHEMA planning;

CREATE VIEW gatherings AS
    SELECT id, title, description, first_day, last_day, cancelled_at, created_at, version, changed_at, response_deadline_days, places FROM planning.gatherings;

CREATE VIEW projects AS
    SELECT id, name, description, created_at FROM planning.projects;

CREATE VIEW gathering_projects AS
    SELECT gathering_id, project_id FROM planning.gathering_projects;

ALTER TABLE invitations
    DROP CONSTRAINT invitations_gathering_id_fkey,
    ADD CONSTRAINT invitations_gathering_id_fkey FOREIGN KEY (gathering_id) REFERENCES planning.gatherings (id);

ALTER TABLE asked_declines
    DROP CONSTRAINT asked_declines_gathering_id_fkey,
    ADD CONSTRAINT asked_declines_gathering_id_fkey FOREIGN KEY (gathering_id) REFERENCES planning.gatherings (id);

ALTER TABLE project_mail_gatherings
    DROP CONSTRAINT project_mail_gatherings_gathering_id_fkey,
    ADD CONSTRAINT project_mail_gatherings_gathering_id_fkey FOREIGN KEY (gathering_id) REFERENCES planning.gatherings (id);

ALTER TABLE project_link_old_links
    DROP CONSTRAINT project_link_old_links_gathering_id_fkey,
    ADD CONSTRAINT project_link_old_links_gathering_id_fkey FOREIGN KEY (gathering_id) REFERENCES planning.gatherings (id);

ALTER TABLE line_ups
    DROP CONSTRAINT line_ups_project_id_fkey,
    ADD CONSTRAINT line_ups_project_id_fkey FOREIGN KEY (project_id) REFERENCES planning.projects (id);

ALTER TABLE project_links
    DROP CONSTRAINT project_links_project_id_fkey,
    ADD CONSTRAINT project_links_project_id_fkey FOREIGN KEY (project_id) REFERENCES planning.projects (id);

ALTER TABLE mail_outbox
    DROP CONSTRAINT mail_outbox_project_id_fkey,
    ADD CONSTRAINT mail_outbox_project_id_fkey FOREIGN KEY (project_id) REFERENCES planning.projects (id);
