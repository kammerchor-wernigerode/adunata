use std::collections::HashSet;

use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

/// Why a field was rejected. The client turns each code into a message from the catalog.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum ErrorCode {
    Required,
    TooLong,
    TooLarge,
    Taken,
    Invalid,
    LastOrganizer,
    BeforeFirstDay,
    FirstDayInPast,
    Ended,
    Cancelled,
    Begun,
    BeforeArrival,
    DeadlinePassed,
    DeadlineInPast,
    Comma,
    Duplicate,
    TooMany,
    Invited,
    Deleted,
    InProject,
    TakenOut,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct FieldError {
    pub field: String,
    pub code: ErrorCode,
    /// The stored value that a taken value collides with, such as a mail address that differs only in case, or the id of a project that no longer exists.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub conflict: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ValidationErrors {
    pub errors: Vec<FieldError>,
}

/// The ids that `other` does not name. A request that names an id in two lists that contradict each other leaves that id out of both.
pub fn only_in(ids: &[i64], other: &[i64]) -> Vec<i64> {
    let other: HashSet<i64> = other.iter().copied().collect();
    ids.iter()
        .copied()
        .filter(|id| !other.contains(id))
        .collect()
}

pub fn field_error(field: &str, code: ErrorCode) -> FieldError {
    FieldError {
        field: field.to_owned(),
        code,
        conflict: None,
    }
}

/// Answers with status 422 and the errors of each field.
pub fn invalid(errors: Vec<FieldError>) -> Response {
    (
        StatusCode::UNPROCESSABLE_ENTITY,
        Json(ValidationErrors { errors }),
    )
        .into_response()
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
