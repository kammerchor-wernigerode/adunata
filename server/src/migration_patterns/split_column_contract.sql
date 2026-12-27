DROP TRIGGER keep_name_and_its_parts_equal ON example.members;
DROP FUNCTION example.keep_name_and_its_parts_equal();

ALTER TABLE example.members
    DROP CONSTRAINT members_name_is_first_and_last_name,
    DROP COLUMN name;
