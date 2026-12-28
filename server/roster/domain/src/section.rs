use std::collections::HashSet;

use kernel::MemberId;

use crate::text::{Refusal, line_of_text};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SectionId(pub i64);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SectionName(String);

impl SectionName {
    pub const MAX_LENGTH: usize = 100;

    pub fn new(value: &str) -> Result<Self, Refusal> {
        line_of_text(value, Self::MAX_LENGTH).map(Self)
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Section {
    pub id: SectionId,
    pub name: SectionName,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Direction {
    Up,
    Down,
}

#[derive(Debug, PartialEq, Eq)]
pub struct UnknownSection;

#[must_use]
pub fn membership_change(
    joining: &[MemberId],
    leaving: &[MemberId],
) -> (Vec<MemberId>, Vec<MemberId>) {
    let only_in = |ids: &[MemberId], other: &[MemberId]| -> Vec<MemberId> {
        let other: HashSet<&MemberId> = other.iter().collect();
        ids.iter()
            .copied()
            .filter(|id| !other.contains(id))
            .collect()
    };
    (only_in(joining, leaving), only_in(leaving, joining))
}

pub fn swap_partner(
    order: &[SectionId],
    id: SectionId,
    direction: Direction,
) -> Result<Option<SectionId>, UnknownSection> {
    let index = order
        .iter()
        .position(|section| *section == id)
        .ok_or(UnknownSection)?;
    let neighbour = match direction {
        Direction::Up => index.checked_sub(1),
        Direction::Down => Some(index + 1).filter(|next| *next < order.len()),
    };
    Ok(neighbour.map(|neighbour| order[neighbour]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_section_name_holds_at_most_100_characters_as_today() {
        assert!(SectionName::new(&"a".repeat(100)).is_ok());
        assert_eq!(SectionName::new(&"a".repeat(101)), Err(Refusal::TooLong));
        assert_eq!(SectionName::new(""), Err(Refusal::Required));
        assert_eq!(SectionName::new("Alt\u{1b}o"), Err(Refusal::Invalid));
    }

    #[test]
    fn a_member_named_in_both_lists_neither_joins_nor_leaves() {
        let (joining, leaving) =
            membership_change(&[MemberId(1), MemberId(2)], &[MemberId(2), MemberId(3)]);
        assert_eq!(joining, [MemberId(1)]);
        assert_eq!(leaving, [MemberId(3)]);
    }

    const ORDER: [SectionId; 3] = [SectionId(7), SectionId(3), SectionId(9)];

    #[test]
    fn a_section_trades_places_with_its_neighbour_in_the_direction() {
        assert_eq!(
            swap_partner(&ORDER, SectionId(3), Direction::Up),
            Ok(Some(SectionId(7)))
        );
        assert_eq!(
            swap_partner(&ORDER, SectionId(3), Direction::Down),
            Ok(Some(SectionId(9)))
        );
    }

    #[test]
    fn a_move_past_either_end_has_no_partner() {
        assert_eq!(swap_partner(&ORDER, SectionId(7), Direction::Up), Ok(None));
        assert_eq!(
            swap_partner(&ORDER, SectionId(9), Direction::Down),
            Ok(None)
        );
    }

    #[test]
    fn a_section_outside_the_order_is_unknown() {
        assert_eq!(
            swap_partner(&ORDER, SectionId(1), Direction::Up),
            Err(UnknownSection)
        );
    }
}
