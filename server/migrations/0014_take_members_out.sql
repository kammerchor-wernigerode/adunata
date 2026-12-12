ALTER TABLE invitations ADD COLUMN taken_out TEXT CHECK (taken_out IN ('gathering', 'line_up'));
