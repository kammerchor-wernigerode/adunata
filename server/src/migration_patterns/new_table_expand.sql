CREATE TABLE example.allergies (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id BIGINT NOT NULL CONSTRAINT allergies_member_id_fkey REFERENCES example.members ON DELETE CASCADE,
    name TEXT NOT NULL
);

CREATE INDEX allergies_member_id ON example.allergies (member_id);

CREATE TABLE example.allergy_notes (
    allergy_id BIGINT PRIMARY KEY CONSTRAINT allergy_notes_allergy_id_fkey REFERENCES example.allergies ON DELETE CASCADE,
    note TEXT NOT NULL
);
