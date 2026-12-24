CREATE SCHEMA configuration;

CREATE TABLE configuration.settings (
    name TEXT PRIMARY KEY CHECK (
        name IN (
            'ensemble.name',
            'contact.mail',
            'legal.privacy-url',
            'legal.imprint-url',
            'localization.default-language',
            'retention.comment-days',
            'retention.response-days'
        )
    ),
    value TEXT NOT NULL CHECK (value <> '')
);
