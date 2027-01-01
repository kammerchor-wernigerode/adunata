ALTER TABLE roster.members ADD COLUMN sheet_music_form TEXT CHECK (sheet_music_form IN ('paper', 'digital'));
