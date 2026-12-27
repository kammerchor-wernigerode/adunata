ALTER TABLE example.members ADD COLUMN nickname TEXT;

UPDATE example.members SET nickname = nick;

ALTER TABLE example.members
    ADD CONSTRAINT members_nickname_key UNIQUE (nickname),
    ADD CONSTRAINT members_nickname_check CHECK (nickname <> ''),
    ADD CONSTRAINT members_nick_is_nickname CHECK (nick IS NOT DISTINCT FROM nickname);

CREATE INDEX members_lower_nickname ON example.members (lower(nickname));

CREATE FUNCTION example.keep_nick_and_nickname_equal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.nickname IS DISTINCT FROM OLD.nickname THEN
        NEW.nick := NEW.nickname;
    ELSE
        NEW.nickname := NEW.nick;
    END IF;
    RETURN NEW;
END
$$;

CREATE TRIGGER keep_nick_and_nickname_equal BEFORE INSERT OR UPDATE ON example.members
    FOR EACH ROW EXECUTE FUNCTION example.keep_nick_and_nickname_equal();
