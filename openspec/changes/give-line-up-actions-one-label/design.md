# Design

## Context

See `proposal.md` for the motivation. The labels come from four texts of the catalogs: `line-up-edit` in `ProjectLineUp.tsx`, `line-up-add-member` and `line-up-add-member-to` in `AddMember.tsx` and `taken-out-edit` in `EditLineUpAt.tsx`. "Add member" of the member list is a text of its own, `members-add`, and stays.

`factory/config.json` lists `.claude/agents/*` under `protected_paths`. The gate fails a branch that changes such a file.

## Goals / Non-Goals

**Goals:**

- The page of a project and the page of a gathering take the shared label from one text, so the two cannot drift apart.
- A list of the other labels that break the new rules reaches the pull request.

**Non-Goals:**

- A fix of any other label.
- A check that finds a break of the rules by itself. Whether two labels mean the same action needs judgement.
- A first mail about the whole project to members who were added without one, the titles of the pages behind the buttons and provisional gatherings.

## Decisions

### Labels as the issue decides them

The issue fixes the four labels of the table in `proposal.md`. "Set" fits adding and taking out, and it says that the organizer decides, while with an invitation the member decides. The label is the same for an empty line-up, because the page behind it is the same. The German label with a name says "im Projekt {name}", because "Projekt" carries the grammar and any name fits behind it. No explaining text stands next to the button. "Invite members" stays the primary button.

### One text for the shared label

`line-up-set` replaces both `line-up-edit` and `line-up-add-member`. `line-up-set-of` replaces `line-up-add-member-to` and `taken-out-set` replaces `taken-out-edit`. Two texts with equal words were the alternative, but they are how the labels came to differ.

The component `AddMember` keeps its name. A new name moves the file and so changes `dev/comments-baseline.json`, which `human_paths` lists, for no visible gain. Its doc comment quotes the labels and follows them.

### Specs name the page after its button

Requirements that call the page "Edit line-up" call it "Set line-up". The alternative was its title "Line-up of {name}", which would change every reference to another form without a gain. The title that the page shows stays.

One scenario of "Link and asking of a member taken out of the line-up" carries the old label in its name. OpenSpec refuses to rename a scenario inside a modified requirement, so "Link and asked state of a member taken out of the line-up" replaces the requirement with the same behavior.

### Three requirements for the rule

The rule of the issue has five points. They stand in three requirements of `user-interface`, because a requirement holds one behavior: one label per action, the object in the label and the same action on another object with the words of a new label.

Buttons such as "Save", "Cancel" and "Back" do not break the rule. They act on the form or the question they stand in, which is the object of the page.

### Other breaks go to the pull request

The builder compares every label of a button or link in `server/locales/en.ftl` and `server/locales/de.ftl` with the three requirements. The list goes into `## Summary` of the build report, because the factory builds the description of the pull request from that section. These texts are the first to check, and the comparison does not end with them:

- `invitations-invite-first` "Invite members" and `invitations-invite-more` "Invite more members".
- `line-up-remind` "Remind line-up ({count})" and `overview-remind` "Remind {count} members", which place the number differently.
- `overview-remind` "Remind {count} members" and `overview-remind-send` "Send reminders" in its dialog.
- "Resend" for the mail of an invitation and for the reminder of a project.

### Role of the UI reviewer is left to a maintainer

The issue asks that `.claude/agents/reviewer-ui.md` names labels among the rules to check. No branch of the factory may change that file, so no task covers it. A maintainer adds "labels of actions" to the first point under "What to look for", which then reads:

> - It follows the rules of the capability `user-interface`: colour roles, alert colours only in their places, type, edges, the width of each area, sections, spacing and the labels of actions.

Until then the reviewer still reads the capability, but its list does not point to the labels. The pull request names this open step.

### Architecture documentation and records

`docs/arc42/08-cross-cutting-concepts.md`, section "Personal links", names the page "Edit line-up" in the paragraph about links to a project. Only that name changes. No other section is affected.

No decision here needs a record. The labels and their rule are behavior that `user-interface` documents, the names of texts and components are details of the code, and the role of a reviewer is tooling for development.

## Risks / Trade-offs

- [Tests that expect no "Add member" on a closed gathering pass without proving anything after the change] → They look for the new label.
- [The rules hold for every label, while some labels break them today] → The pull request names each one, so that a person can decide about it.
- [The German label with a name is longer] → The link already wraps and breaks long names, and the end-to-end test of a name of 100 characters stays.
- [The step for the maintainer gets lost once the issue closes] → `spec.md` of the job and the pull request both name it.
