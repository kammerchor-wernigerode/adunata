ALTER TABLE invitations ADD COLUMN notified BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE invitations ALTER COLUMN notified DROP DEFAULT;

CREATE TABLE line_ups (
    project_id BIGINT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    member_id BIGINT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, member_id)
);

CREATE INDEX line_ups_member_id ON line_ups (member_id);

INSERT INTO line_ups (project_id, member_id)
SELECT DISTINCT gathering_projects.project_id, invitations.member_id
FROM invitations
JOIN gathering_projects ON gathering_projects.gathering_id = invitations.gathering_id;

INSERT INTO invitations (gathering_id, member_id, notified)
SELECT DISTINCT gathering_projects.gathering_id, line_ups.member_id, false
FROM line_ups
JOIN gathering_projects ON gathering_projects.project_id = line_ups.project_id
JOIN gatherings ON gatherings.id = gathering_projects.gathering_id
JOIN members ON members.id = line_ups.member_id
WHERE members.active AND gatherings.cancelled_at IS NULL AND gatherings.last_day >= CURRENT_DATE - 1
ON CONFLICT (gathering_id, member_id) DO NOTHING;
