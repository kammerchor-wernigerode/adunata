#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SectionId(pub i64);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Direction {
    Up,
    Down,
}

#[derive(Debug, PartialEq, Eq)]
pub struct UnknownSection;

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
