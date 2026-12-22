CREATE SCHEMA access;

ALTER TABLE organizers SET SCHEMA access;
ALTER TABLE sign_in_links SET SCHEMA access;
ALTER TABLE sessions SET SCHEMA access;

ALTER TABLE access.sign_in_links ALTER COLUMN created_at DROP DEFAULT;

ALTER TABLE access.sessions DROP COLUMN created_at;
