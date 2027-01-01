INSERT INTO roster.sections (id, name, position) OVERRIDING SYSTEM VALUE VALUES (100, 'Alto', 0);
INSERT INTO roster.members (id, first_name, last_name, mail, language, active, section_id, sheet_music_form, created_at) OVERRIDING SYSTEM VALUE VALUES (1200, 'Anna', 'Bergmann', 'anna@example.org', 'de', true, 100, 'digital', '2026-01-05T09:00:00Z');
INSERT INTO planning.gatherings (id, title, places, first_day, last_day, cancelled_at) OVERRIDING SYSTEM VALUE VALUES
    (300, 'Rehearsal weekend', ARRAY['Drübeck Abbey'], '2027-03-14', '2027-03-16', NULL),
    (301, 'Concert', ARRAY['Drübeck Abbey'], '2020-05-01', '2020-05-02', '2020-04-01T00:00:00Z');
INSERT INTO planning.projects (id, name) OVERRIDING SYSTEM VALUE VALUES (400, 'Passion'), (401, 'Requiem'), (402, 'Vespers');
INSERT INTO participation.invitations (id, gathering_id, member_id, secret_hash, created_at, notified, taken_out) OVERRIDING SYSTEM VALUE VALUES
    (500, 300, 1200, '\x01', '2027-02-01T10:00:00Z', true, NULL),
    (501, 301, 1200, NULL, '2020-03-01T10:00:00Z', false, 'line_up');
INSERT INTO participation.responses (invitation_id, status, arrival, departure, beds, bed_count, car, free_seats, needs_ride, comment, changed_by, changed_at) VALUES
    (500, 'accepted', '2027-03-14T18:00', '2027-03-16T15:00', 'need', 2, true, 3, false, 'Late on Friday', 'member', '2027-02-20T08:30:00Z'),
    (501, 'accepted', NULL, NULL, 'none', NULL, false, NULL, true, NULL, 'organizer', '2020-03-02T10:00:00Z');
INSERT INTO participation.line_ups (project_id, member_id) VALUES (401, 1200);
INSERT INTO participation.shortlists (project_id, member_id) VALUES (402, 1200);
INSERT INTO participation.project_links (project_id, member_id, secret_hash, asked, created_at) VALUES (400, 1200, '\x02', true, '2027-01-10T10:00:00Z');
INSERT INTO participation.asked_declines (project_id, member_id, gathering_id, comment, changed_at) VALUES (400, 1200, 300, 'On holiday', '2027-01-11T10:00:00Z');
INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) VALUES (400, 1200, 300);
INSERT INTO participation.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) VALUES (400, 1200, 301, '\x03', '\x02');
INSERT INTO participation.heard_schedules (member_id, gathering_id, first_day, last_day, start_time, start_zone, end_time, end_zone, days_probable, places, places_probable, mail_waits) VALUES (1200, 300, '2027-03-07', '2027-03-09', '18:00', 'Europe/Berlin', '13:00', 'Europe/Lisbon', true, ARRAY['Community hall'], true, true);
INSERT INTO access.organizers (member_id) VALUES (1200);
INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at, used_at) VALUES (1200, '\x04', '2027-01-01T08:00:00Z', '2027-01-01T08:15:00Z', '2027-01-01T08:05:00Z');
INSERT INTO access.sessions (member_id, secret_hash, expires_at) VALUES (1200, '\x05', '2027-01-15T08:05:00Z');
INSERT INTO delivery.messages (member_id, reference, recipient, recipient_name, subject, text_body, html_body, calendar, attempts, next_attempt_at, created_at, expires_at, sent_at, failed_at) VALUES
    (1200, 'sign-in/1200', NULL, NULL, NULL, NULL, NULL, NULL, 1, '2027-01-01T08:00:00Z', '2027-01-01T08:00:00Z', '2027-01-01T08:15:00Z', '2027-01-01T08:00:10Z', NULL),
    (1200, 'project/400', NULL, NULL, NULL, NULL, NULL, NULL, 2, '2027-01-10T10:01:00Z', '2027-01-10T10:00:00Z', NULL, '2027-01-10T10:01:05Z', NULL),
    (1200, 'invitation/501', NULL, NULL, NULL, NULL, NULL, NULL, 9, '2027-01-12T10:00:00Z', '2027-01-11T10:00:00Z', NULL, NULL, '2027-01-12T10:00:05Z'),
    (1200, 'invitation/500', 'anna@example.org', 'Anna Bergmann', 'Invitation', 'text', 'html', 'BEGIN:VCALENDAR', 0, '2027-02-01T10:00:00Z', '2027-02-01T10:00:00Z', NULL, NULL, NULL);
