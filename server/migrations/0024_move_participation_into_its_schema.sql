CREATE SCHEMA participation;

ALTER TABLE invitations SET SCHEMA participation;
ALTER TABLE responses SET SCHEMA participation;
ALTER TABLE line_ups SET SCHEMA participation;
ALTER TABLE project_links SET SCHEMA participation;
ALTER TABLE asked_declines SET SCHEMA participation;
ALTER TABLE project_mail_gatherings SET SCHEMA participation;
ALTER TABLE project_link_old_links SET SCHEMA participation;

CREATE VIEW invitations AS
    SELECT id, gathering_id, member_id, secret_hash, created_at, notified, taken_out FROM participation.invitations;

CREATE VIEW responses AS
    SELECT invitation_id, status, arrival, departure, beds, bed_count, comment, changed_by, changed_at, car, free_seats, needs_ride FROM participation.responses;

CREATE VIEW line_ups AS
    SELECT project_id, member_id FROM participation.line_ups;

CREATE VIEW project_links AS
    SELECT project_id, member_id, secret_hash, asked, created_at FROM participation.project_links;

CREATE VIEW asked_declines AS
    SELECT project_id, member_id, gathering_id, comment, changed_at FROM participation.asked_declines;

CREATE VIEW project_mail_gatherings AS
    SELECT project_id, member_id, gathering_id FROM participation.project_mail_gatherings;

CREATE VIEW project_link_old_links AS
    SELECT project_id, member_id, gathering_id, secret_hash, link_hash FROM participation.project_link_old_links;
