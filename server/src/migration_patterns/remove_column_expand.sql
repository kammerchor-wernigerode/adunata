ALTER TABLE example.members ALTER COLUMN number SET DEFAULT gen_random_uuid()::text;
