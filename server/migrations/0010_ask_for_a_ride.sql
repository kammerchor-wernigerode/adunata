ALTER TABLE responses
    ADD COLUMN needs_ride BOOLEAN NOT NULL DEFAULT false,
    ADD CONSTRAINT responses_ride_without_car CHECK (
        NOT needs_ride OR car IS FALSE
    ),
    ADD CONSTRAINT responses_no_ride_when_declined CHECK (
        status <> 'declined' OR NOT needs_ride
    );
