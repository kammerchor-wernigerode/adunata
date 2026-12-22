CREATE SCHEMA delivery;

ALTER TABLE mail_outbox SET SCHEMA delivery;
ALTER TABLE delivery.mail_outbox RENAME TO messages;
ALTER TABLE delivery.messages RENAME CONSTRAINT mail_outbox_pkey TO messages_pkey;
ALTER TABLE delivery.messages RENAME CONSTRAINT mail_outbox_member TO messages_member_id_fkey;
ALTER TABLE delivery.messages RENAME CONSTRAINT mail_outbox_content_while_pending TO messages_content_while_waiting;
ALTER INDEX delivery.mail_outbox_due RENAME TO messages_due;
ALTER INDEX delivery.mail_outbox_member_id RENAME TO messages_member_id;

ALTER TABLE delivery.messages
    ADD COLUMN recipient_name TEXT,
    ADD COLUMN reference TEXT;

UPDATE delivery.messages SET reference = CASE
    WHEN invitation_id IS NOT NULL THEN 'invitation/' || invitation_id
    ELSE 'project/' || project_id
END
WHERE invitation_id IS NOT NULL OR project_id IS NOT NULL;

UPDATE delivery.messages SET recipient = members.mail, recipient_name = members.first_name || ' ' || members.last_name
FROM roster.members
WHERE members.id = messages.member_id AND messages.sent_at IS NULL AND messages.failed_at IS NULL;

ALTER TABLE delivery.messages
    DROP COLUMN invitation_id,
    DROP COLUMN project_id,
    DROP CONSTRAINT mail_outbox_calendar_while_pending,
    ADD CONSTRAINT messages_optional_content_while_waiting CHECK (
        (recipient_name IS NULL AND calendar IS NULL) OR (sent_at IS NULL AND failed_at IS NULL)
    );

CREATE INDEX messages_reference ON delivery.messages (reference);
CREATE INDEX messages_invitation_of_view ON delivery.messages (
    (CASE WHEN reference LIKE 'invitation/%' THEN split_part(reference, '/', 2)::bigint END), id
);
CREATE INDEX messages_project_of_view ON delivery.messages (
    (CASE WHEN reference LIKE 'project/%' THEN split_part(reference, '/', 2)::bigint END), member_id, id
);

CREATE VIEW mail_outbox AS
    SELECT id, recipient, subject, text_body, html_body, attempts, next_attempt_at, sent_at, failed_at, created_at, calendar, member_id,
        CASE WHEN reference LIKE 'invitation/%' THEN split_part(reference, '/', 2)::bigint END AS invitation_id,
        CASE WHEN reference LIKE 'project/%' THEN split_part(reference, '/', 2)::bigint END AS project_id
    FROM delivery.messages;
