mod deliver;
mod messages;
mod ports;
#[cfg(test)]
mod testing;

pub use deliver::{Attempt, deliver_next_message};
pub use delivery_domain::{
    Frame, Letter, MUTED, MemberId, Message, MessageId, NewMessage, Recipient, Reference,
    SEPARATOR, STRIP_EDGE, State, button, escape_html, heading, legal_footer, muted,
};
pub use messages::{
    correct_recipient_in, hold_waiting_messages_of_member_in, newest_messages_in, queue_message_in,
    records_of_member_in, release_messages_in, remove_messages_in, remove_messages_of_member_in,
    withdraw_messages_in, withdraw_messages_of_member_in,
};
pub use ports::{
    Clock, DeliveryFailure, Mailer, MessageQueries, MessageRecord, MessageRepository,
    NewestMessage, Progress,
};
