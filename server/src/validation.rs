use std::collections::HashSet;

pub use web::{
    ErrorCode, FieldError, ValidationErrors, field_error, holds_control_character, invalid,
};

/// The ids that `other` does not name.
pub fn only_in(ids: &[i64], other: &[i64]) -> Vec<i64> {
    let other: HashSet<i64> = other.iter().copied().collect();
    ids.iter()
        .copied()
        .filter(|id| !other.contains(id))
        .collect()
}

pub fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .is_some_and(sqlx::error::DatabaseError::is_unique_violation)
}

pub fn is_foreign_key_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .is_some_and(sqlx::error::DatabaseError::is_foreign_key_violation)
}

#[cfg(test)]
mod tests {
    use super::only_in;

    #[test]
    fn only_in_leaves_out_what_the_other_list_names() {
        assert_eq!(only_in(&[1, 2, 3], &[2, 4]), vec![1, 3]);
        assert_eq!(only_in(&[2], &[2]), Vec::<i64>::new());
        assert_eq!(only_in(&[1, 1], &[]), vec![1, 1]);
    }
}
