use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use std::convert::Infallible;

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum::{Extension, Json};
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
    Changed,
    Deleted,
    InProject,
    TakenOut,
    NoOpenGathering,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct FieldError {
    pub field: String,
    pub code: ErrorCode,
    /// The stored value that a taken value collides with, such as a mail address that differs only in case, or the id of a project that no longer exists.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub conflict: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct UseCase(pub &'static str);

#[must_use]
pub fn action(use_case: &'static str, response: Response) -> Response {
    (Extension(UseCase(use_case)), response).into_response()
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ValidationErrors {
    pub errors: Vec<FieldError>,
}

pub struct Wired<S>(pub S);

impl<S: Clone + Send + Sync> FromRequestParts<S> for Wired<S> {
    type Rejection = Infallible;

    fn from_request_parts(
        _: &mut Parts,
        state: &S,
    ) -> impl Future<Output = Result<Self, Self::Rejection>> + Send {
        std::future::ready(Ok(Self(state.clone())))
    }
}

#[deprecated(
    note = "copy of the check of Roster for the old code and the names from the configuration, removed by the change that moves the last context whose old code uses it"
)]
#[must_use]
pub fn holds_control_character(text: &str, several_lines: bool) -> bool {
    text.chars().any(|character| {
        character.is_control() && !(several_lines && matches!(character, '\n' | '\r' | '\t'))
    })
}

#[must_use]
pub fn field_error(field: &str, code: ErrorCode) -> FieldError {
    FieldError {
        field: field.to_owned(),
        code,
        conflict: None,
    }
}

#[must_use]
pub fn bearer_secret(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(header::AUTHORIZATION)?
        .to_str()
        .ok()?
        .strip_prefix("Bearer ")
        .map(str::trim)
        .filter(|secret| !secret.is_empty())
}

#[must_use]
pub fn invalid(errors: Vec<FieldError>) -> Response {
    (
        StatusCode::UNPROCESSABLE_ENTITY,
        Json(ValidationErrors { errors }),
    )
        .into_response()
}

#[cfg(test)]
#[expect(deprecated, reason = "tests of the transitional copy itself")]
mod tests {
    use super::holds_control_character;

    #[test]
    fn one_line_refuses_every_control_character() {
        for text in ["a\0b", "a\u{1b}b", "a\u{7f}b", "a\u{85}b", "a\nb"] {
            assert!(holds_control_character(text, false), "{text:?}");
        }
    }

    #[test]
    fn several_lines_allow_line_breaks_and_tabs_only() {
        assert!(!holds_control_character("a\r\n\tb", true));
        assert!(holds_control_character("a\0b", true));
        assert!(holds_control_character("a\u{7}b", true));
    }

    #[test]
    fn format_characters_stay_allowed() {
        assert!(!holds_control_character("a\u{200d}b", false));
        assert!(!holds_control_character("a\u{200d}b", true));
    }
}
