# Design

## Context

See `proposal.md` for the motivation. The overview is a query of Participation, `overview` in `server/participation/application/src/lists.rs`. It reads the standings at the gathering and turns those that stand into rows with `entries_of`. `mail_all` in `server/participation/application/src/invitations.rs` decides who gets a reminder or a notification. It combines `Gathering::check_open` and `check_reminder`, the rule about inactive members and `awaits_reminder` or `awaits_notification` of `Invitation`. The line-up of a project carries `remindable` and `notifiable` from the function that also picks the recipients of its mails.

On the client, `useInvitationQueries` loads the invitations and the members, or the line-up and the sections for a gathering in a project. `InvitationActions` uses them, and `OverviewSummary` filters the rows for both counts. The page counts its areas that are out of date with `queriesAbovePage` to find the place of the warning about the last state.

## Goals / Non-Goals

**Goals:**

- One place in the domain holds the rule for the recipients of each mail, for the send and for the read.
- The page looks and behaves as before once its data are there.

**Non-Goals:**

- The pages that show members or invitations, such as the page to invite and its preselection. They keep their requests.
- The requests for the line-up at the gathering and for the sections, which the loader starts before it knows whether the gathering lies in a project. A gathering outside of a project does not wait for them, as today.
- The CSV file of the overview.

## Decisions

### The overview counts the active members without a row

The use case reads `active_members` of the port `Suppliers` in the transaction that reads the rows and counts those whose id has no row. The field is a number, as the issue asks, and it follows one rule for every gathering. A member who is taken out has no row and counts, because an invitation takes such a member back.

A count that is 0 for a closed gathering or one in a project was rejected. It would say that everyone is invited where nobody can be invited, and the page asks for the number only where it offers to invite. The ids of the members left were rejected, because no page needs them.

### Each row says who is a recipient

This settles the open point of the issue with yes. The rows carry `remindable` and `notifiable`, with the names and the meaning that the line-up of a project uses. A flag is false while the server refuses the mail, so it is true exactly for a recipient.

The rule moves to a place that both use cases call. `Standing` and `Invitation` describe the same invitation for reading and for changing, so `Standing` gets `awaits_reminder` and `awaits_notification` too. The rule that a reminder reaches an inactive member only outside of projects moves from `mail_all` to `Gathering`. A test compares the flags with what the reminder and the notification queue, so the two cannot drift apart. Two counts in the overview were rejected, because the question before "Notify line-up" names the members.

### The page keeps the state of the gathering as a second condition

`OverviewSummary` counts the flags and still shows the actions only while the gathering is open for them. The flags already cover this in one answer. The gathering and its overview are two requests, though. After a cancellation the gathering loads first, and without the condition the buttons would stand next to "Cancelled" until the overview has loaded, or for longer if it fails. The rules about a single member go from the client.

### The section needs the overview, and its warning counts once

`useInvitationQueries` puts the overview in the place of the invitations and drops the members. An open gathering in no project then needs only the overview for its section, and one in a project needs the overview, the line-up and the sections. "Nobody invited yet" and "Nobody at this gathering yet" follow from an overview without rows.

When the overview fails for the first time, both areas show their failure. That is what the page shows today when both requests fail. A section that hides only the link to invite was rejected, because nothing there would say that something is missing.

For the warning about the last state the section counts only the line-up and the sections. If the overview counted for both areas, one failed reload would look like two old areas and move the warning above the page.

### A send of invitations changes the overview that the page holds

The page to invite already adds the new members to the list of invitations it holds, which the page of the gathering read until now. It now also sets `leftToInvite` in the cached overview with `changeCached`, before it opens the page of the gathering. It subtracts the members of the send who have no new row in that overview, because the number counts exactly the members without a row. So it does not depend on when the overview was read. An overview that a link loads ahead while the send runs may come from before or from after the send, and subtracting every member of the send from it could count them twice. A new row is one whose invitation the page to invite does not know. It belongs to a member of the send if the name is the same, because a row carries no id of the member. The list of the choice holds the members of an earlier send without the id of their invitation until it loads again. Each of them takes a new row of the same name first. Each new row stands for one member, so a namesake needs a row of their own. The number never falls below the number of members that the choice still offers, because the overview may be older than the list of the choice and miss a member who was added since. That number alone was rejected, because the list may be the older one of the two. A load of the overview that still runs after the send is cancelled first, as `changeOverviewRows` does, because its answer may come from before the send. An overview without rows cannot get rows this way, because the client does not know the new invitations. Its total of pending responses therefore rises by the invited members, and the section counts a gathering as one without invitations only if the overview has neither a row nor a pending response. So everything that the page says until the next answer comes from the overview it holds, and that answer replaces all of it at once. If the server answers that the send invited nobody, the client cannot tell whether the members became inactive or somebody else invited them. An overview without rows is then dropped, and the page loads it like on a first visit instead of saying something that may be wrong. Reading the notice about the invited members instead was rejected, because the notice is gone when the organizer opens the page again. The totals of an overview with rows stay, because the summary counts the rows next to them. Dropping the cached overview after every send was rejected, because the old responses would give way to a skeleton and, after a failed reload, to a failure.

`changeCached` marks the overview as just loaded, so the loader of the page of the gathering would show it without a request and the new rows would come in late. The overview is therefore invalidated right after the change, without a load of its own. The loader then loads it before the page appears, within the 1 second of every page, and the changed count stands in only when the answer takes longer or fails. The refresh after the navigation leaves the overview out, because a second request would throw the first one away. It marks the invitations as out of date without loading them, because only the page to invite reads them.

An answer that an organizer saves on the page of an invitation changes the row in the cache when the reload fails. That change sets `remindable` to false, because a member with an answer gets no reminder.

A resend from a row changes that row in the cache too and gives it an active link. The change also sets `remindable`, because a pending member with a renewed link gets the reminder. This keeps one small copy of the rule in the client, for the row that a mail has just gone out to. Without it a failed reload would leave the member out of "Remind {count} members" although the mail reaches them.

The page of an invitation sends the invitation again and revokes the link. Both change the row in the cache at once and load the overview again without waiting for it, as the resend from a row does. So a slow reload neither holds back the notice nor leaves the old row on the page of the gathering. A revoked link sets `remindable` to false.

### Other pages change the overview they make out of date

The page of the gathering used to work out the reminder from the rows and the gathering, and the members left to invite from the list of members. Now it reads both from the overview, so two more pages change the overview that the client holds before they mark it as out of date.

- A saved gathering sets `remindable` in each row by the same rule as a resend, because a later deadline or a project changes who is reminded. The page checks on its own whether the gathering is cancelled, has begun or is past its deadline, so the rule leaves these out. `notifiable` stays as it is.
- A saved member who is active and was not before raises `leftToInvite` in every overview that the client holds. A member who was inactive before counts only in an overview without a row of that name, because a row carries no id of the member. A new member has no row and always counts. A form counts its member only once, also when the role fails to save and the organizer saves again.

A member who becomes inactive or is deleted does not lower the number, because the client does not know in which gatherings the member was left to invite.

### The page to invite loads its lists before it appears

The page of a gathering used to load the members and the invitations, so the page to invite found them in the cache. Its loader now starts its lists itself, together with the request for the gathering, and waits for them without a limit, because the page has no skeleton. `loadPage` was rejected, because it lets the page appear after 1 second. So the choice appears together with its title.

The loader requests only the lists that the client does not hold. Lists it holds show at once, and the page loads them again when it opens if they are out of date, as before. So a slow reload of lists that are there holds no page back, for example when the organizer goes back to the choice right after a send. A gathering that takes no invitations leads to its own page as before, and the lists are then loaded for nothing. The wait for the lists can last longer than the 10 seconds for which the gathering counts as fresh. Loading the gathering again as the page appears would hold the choice back meanwhile. The page therefore takes the gathering from its loader and does not load it again when it opens. A second load in the loader was rejected, because its failure would replace a page whose data are all there. Waiting for the gathering first was rejected, because "One step for a fast page" asks for all requests at once and every other visit would pay a second round trip.

### arc42

- `docs/arc42/08-cross-cutting-concepts.md`, "State of a source of data": a sentence about data that two areas need. Each area shows the failure and loads the data again for both, and a failed reload counts for the first area only.
- The other decisions concern the fields of one answer and need no section. "Structure of a context" already says that a query returns a read model.

No decision needs a record. The section above holds the subject of the one about areas, the others are no architecture, and no existing record changes.

## Risks / Trade-offs

- [A failed overview now also hides the actions of the section, where the invitations alone could show them before.] → Accepted. One retry brings both back, and "Cancel gathering" and "Delete gathering" stay.
- [The change of the cached rows after a resend and after a saved gathering repeats the rule for a pending member.] → Accepted. It holds only until the overview has loaded again.
- [The choice may still offer a member whom somebody else invited or who became inactive since, and the count then stays too high.] → Accepted. It matters only while the reload is slow or fails, and a link to invite too many costs less than a missing one.
- [After a member became inactive or was deleted, the count stays too high until the overview has loaded again.] → Accepted for the same reason.
- [A new row of a namesake whom somebody else invites during the send counts as the row of the member of the send.] → Accepted. The page then offers to invite until the overview has loaded again, and the choice shows who is left.
- [Each read of the overview and of its CSV file reads the active members as well.] → Accepted. It is one query over the members of one ensemble, and the page saves two requests.
- [An older client that still runs in a tab ignores the new fields.] → No action. It keeps its own requests, which stay in the API.
- [The delta builds on `drop-product-name-from-texts`, which is merged and not archived. Both change "Failure of an area" of `user-interface`.] → Archive `drop-product-name-from-texts` first. In the other order its delta removes the sentence and the scenario about data that two areas need.
