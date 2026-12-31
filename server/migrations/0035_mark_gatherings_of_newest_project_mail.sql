ALTER TABLE participation.project_mail_gatherings
    ADD COLUMN in_newest_mail BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE participation.project_mail_gatherings
    ALTER COLUMN in_newest_mail SET DEFAULT false;
