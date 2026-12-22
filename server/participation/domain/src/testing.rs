use kernel::{GatheringId, MemberId, ProjectId};
use time::macros::{date, datetime};
use time::{Date, OffsetDateTime};

use crate::{
    Beds, Car, ChangedBy, Gathering, Invitation, InvitationId, LineUp, Period, Phase, Response,
    ResponseStatus, SecretHash, Standing, TakenOut,
};

pub const TODAY: Date = date!(2027 - 03 - 14);
pub const MOMENT: OffsetDateTime = datetime!(2027-03-14 12:00 UTC);

pub fn hash(secret: &str) -> SecretHash {
    SecretHash(secret.as_bytes().to_vec())
}

pub fn fresh() -> impl FnMut() -> Result<SecretHash, ()> {
    let mut count = 0;
    move || {
        count += 1;
        Ok(hash(&format!("fresh-{count}")))
    }
}

pub fn members(ids: &[i64]) -> Vec<MemberId> {
    ids.iter().copied().map(MemberId).collect()
}

pub fn accepted() -> Response {
    Response::restored(
        ResponseStatus::Accepted,
        Period::default(),
        Some(Beds::None),
        Some(Car::None),
        None,
    )
}

pub fn declined(comment: Option<&str>) -> Response {
    Response::declined(comment.map(str::to_owned))
}

pub fn gathering(id: i64, projects: &[i64]) -> Gathering {
    Gathering {
        id: GatheringId(id),
        first_day: TODAY,
        last_day: TODAY,
        cancelled: false,
        phase: Phase::Open,
        projects: projects.iter().copied().map(ProjectId).collect(),
    }
}

pub fn placed(gathering: i64, member: i64) -> Invitation {
    let standing = Standing {
        id: Some(InvitationId(gathering * 100 + member)),
        ..Invitation::placed(GatheringId(gathering), MemberId(member)).standing()
    };
    Invitation::restored(standing, None)
}

pub fn notified(gathering: i64, member: i64) -> Invitation {
    let mut invitation = placed(gathering, member);
    invitation.mailed(hash(&format!("link-{gathering}-{member}")));
    invitation
}

pub fn answered(gathering: i64, member: i64, response: Response) -> Invitation {
    let mut invitation = notified(gathering, member);
    invitation.respond(response, ChangedBy::Member, MOMENT);
    invitation
}

pub fn taken_out(gathering: i64, member: i64, reason: TakenOut) -> Invitation {
    let mut invitation = notified(gathering, member);
    invitation.take_out(reason);
    invitation
}

pub fn line_up(project: i64, ids: &[i64]) -> LineUp {
    let mut line_up = LineUp::empty(ProjectId(project));
    line_up.join(&members(ids));
    line_up
}
