UPDATE example.members SET language = 'en' WHERE language IS NULL;

ALTER TABLE example.members ALTER COLUMN language SET NOT NULL;

CREATE FUNCTION example.replace_missing_language() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.language := 'en';
    RETURN NEW;
END
$$;

CREATE TRIGGER replace_missing_language BEFORE INSERT OR UPDATE ON example.members
    FOR EACH ROW WHEN (NEW.language IS NULL) EXECUTE FUNCTION example.replace_missing_language();
