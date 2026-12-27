ALTER TABLE example.allergies
    DROP CONSTRAINT allergies_member_id_fkey,
    ADD CONSTRAINT allergies_member_id_fkey FOREIGN KEY (member_id) REFERENCES example.members;

ALTER TABLE example.allergy_notes
    DROP CONSTRAINT allergy_notes_allergy_id_fkey,
    ADD CONSTRAINT allergy_notes_allergy_id_fkey FOREIGN KEY (allergy_id) REFERENCES example.allergies;
