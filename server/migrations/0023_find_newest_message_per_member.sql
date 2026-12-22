CREATE INDEX messages_reference_member ON delivery.messages (reference, member_id, id);

DROP INDEX delivery.messages_reference;
