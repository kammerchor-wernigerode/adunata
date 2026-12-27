DROP TRIGGER keep_nick_and_nickname_equal ON example.members;
DROP FUNCTION example.keep_nick_and_nickname_equal();

ALTER TABLE example.members
    ALTER COLUMN nickname SET DEFAULT gen_random_uuid()::text,
    DROP CONSTRAINT members_nick_is_nickname,
    DROP COLUMN nick;
