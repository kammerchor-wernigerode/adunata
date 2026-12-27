ALTER TABLE example.members
    ADD COLUMN first_name TEXT,
    ADD COLUMN last_name TEXT;

UPDATE example.members SET
    first_name = split_part(name, ' ', 1),
    last_name = CASE WHEN strpos(name, ' ') > 0 THEN substr(name, strpos(name, ' ') + 1) END;

ALTER TABLE example.members ADD CONSTRAINT members_name_is_first_and_last_name
    CHECK (name IS NOT DISTINCT FROM coalesce(first_name || ' ' || last_name, first_name, last_name));

CREATE FUNCTION example.keep_name_and_its_parts_equal() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.first_name, NEW.last_name) IS DISTINCT FROM (OLD.first_name, OLD.last_name) THEN
        NEW.name := coalesce(NEW.first_name || ' ' || NEW.last_name, NEW.first_name, NEW.last_name);
    ELSIF NEW.name IS DISTINCT FROM OLD.name THEN
        NEW.first_name := split_part(NEW.name, ' ', 1);
        NEW.last_name := CASE WHEN strpos(NEW.name, ' ') > 0 THEN substr(NEW.name, strpos(NEW.name, ' ') + 1) END;
    END IF;
    RETURN NEW;
END
$$;

CREATE TRIGGER keep_name_and_its_parts_equal BEFORE INSERT OR UPDATE ON example.members
    FOR EACH ROW EXECUTE FUNCTION example.keep_name_and_its_parts_equal();
