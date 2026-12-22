CREATE SCHEMA roster;

ALTER TABLE members SET SCHEMA roster;
ALTER TABLE sections SET SCHEMA roster;

CREATE TABLE organizers (
    member_id BIGINT PRIMARY KEY REFERENCES roster.members (id)
);

INSERT INTO organizers (member_id) SELECT id FROM roster.members WHERE active AND organizer;

ALTER TABLE roster.members DROP COLUMN organizer;

CREATE VIEW members AS
    SELECT id, first_name, last_name, mail, language, active, created_at, section_id FROM roster.members;

ALTER TABLE sign_in_links
    DROP CONSTRAINT sign_in_links_member_id_fkey,
    ADD CONSTRAINT sign_in_links_member_id_fkey FOREIGN KEY (member_id) REFERENCES roster.members (id);

ALTER TABLE sessions
    DROP CONSTRAINT sessions_member_id_fkey,
    ADD CONSTRAINT sessions_member_id_fkey FOREIGN KEY (member_id) REFERENCES roster.members (id);

ALTER TABLE invitations
    DROP CONSTRAINT invitations_member_id_fkey,
    ADD CONSTRAINT invitations_member_id_fkey FOREIGN KEY (member_id) REFERENCES roster.members (id);

ALTER TABLE line_ups
    DROP CONSTRAINT line_ups_member_id_fkey,
    ADD CONSTRAINT line_ups_member_id_fkey FOREIGN KEY (member_id) REFERENCES roster.members (id);

ALTER TABLE mail_outbox
    DROP CONSTRAINT mail_outbox_member,
    ADD CONSTRAINT mail_outbox_member FOREIGN KEY (member_id) REFERENCES roster.members (id);

ALTER TABLE project_links
    DROP CONSTRAINT project_links_member_id_fkey,
    ADD CONSTRAINT project_links_member_id_fkey FOREIGN KEY (member_id) REFERENCES roster.members (id);
