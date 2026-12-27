CREATE FUNCTION pg_temp.utf8_bytes(value text) RETURNS text LANGUAGE sql
RETURN regexp_replace(encode(convert_to(value, 'UTF8'), 'hex'), '(..)', '\1 ', 'g');

DELETE FROM configuration.settings
WHERE name = 'contact.mail'
    AND pg_temp.utf8_bytes(value) ~ '([01][0-9a-f]|20|7f|e2 80 8[cd]|e2 a0 80|f0 9d 85 99) ';

UPDATE configuration.settings
SET value = convert_from(
    decode(
        regexp_replace(
            pg_temp.utf8_bytes(value),
            '(c2 ad|cd 8f|d8 8[0-5]|d8 9c|db 9d|dc 8f|e0 a2 9[01]|e0 a3 a2|e1 85 9f|e1 85 a0|e1 9e b[45]|e1 a0 8[b-f]|e2 80 8[bef]|e2 80 a[a-e]|e2 81 a.|e3 85 a4|ef b8 8.|ef bb bf|ef be a0|ef bf b[0-9ab]|f0 91 82 bd|f0 91 83 8d|f0 93 90 b.|f0 9b b2 a[0-3]|f0 9d 85 b[3-9a]|f3 a0 .. ..) ',
            '',
            'g'
        ),
        'hex'
    ),
    'UTF8'
)
WHERE name = 'contact.mail';

DROP FUNCTION pg_temp.utf8_bytes(text);

UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 29);
