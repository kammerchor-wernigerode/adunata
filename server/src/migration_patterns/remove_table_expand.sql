ALTER TABLE example.keys
    DROP CONSTRAINT keys_member_id_fkey,
    ADD CONSTRAINT keys_member_id_fkey FOREIGN KEY (member_id) REFERENCES example.members ON DELETE CASCADE;
