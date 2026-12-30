# Design

## Context

See proposal.md for the motivation. All texts live in `server/locales/de.ftl`, which server and client share. Most texts get a name through one variable and need only a new wording. Five texts get several names of projects as one joined string, so the catalog cannot see how many there are: `gathering-part-of`, `project-also-in`, `line-up-nobody-text`, `line-up-member-stays` and `projects-preview-join`. The texts `projects-preview-join-both` and `projects-preview-join-several` always name at least two projects.

The changes `give-line-up-actions-one-label`, `unify-empty-states` and `notify-line-up-of-project` are merged and not archived. This change modifies some requirements that `give-line-up-actions-one-label` renames or modifies, such as "Page "Set line-up"" and "Gathering in a project without members". It also modifies requirements that `notify-line-up-of-project` renames or adds, namely "Dialog of "Notify line-up" on the overview" and two about the mail "Notify line-up", which uses the request and the preheader of the reminder of a project. Its deltas start from the newer text, so they apply once the older changes are archived first.

## Goals / Non-Goals

**Goals:**

- Every German text of the audit is right for a name of any gender and for one or several names.

**Non-Goals:**

- A field for the gender or the article of a name.
- Names of people.
- The English texts and the label `line-up-set-of`, which already holds a fixed word.

## Decisions

### Wording

The issue decides the fixed words "Treffen", "Projekt" and "Register", that a place stands alone or behind a colon and that the cancellation sentence names no place. The German texts below follow from that. `…` stands for the unchanged rest.

|Text|German text|
|-|-|
|`cancellation-mail-body`|`{ $title }, { $span }, findet nicht statt. Du musst nichts weiter tun.`|
|`project-mail-request`, `project-mail-again-request`|`… ob du im Projekt { $name } mitwirkst. …`|
|`project-mail-reminder-subject`|`Erinnerung: { $name }, ein Treffen offen`, `Erinnerung: { $name }, { $count } Treffen offen`|
|`project-mail-reminder-preheader`|`Sag uns zum Treffen { $titles }, ob du kommst.`, for exactly two gatherings `Sag uns zu den Treffen { $titles }, ob du kommst.`|
|`project-mail-reminder-titles-more`|`{ $first } und zu { $others } weiteren Treffen`|
|`project-mail-reminder-request`|`du wirkst im Projekt { $name } mit. …`|
|`gathering-part-of`|`Teil des Projekts { $names }`, `Teil der Projekte { $names }`|
|`invite-gathering`|`zum Treffen { $title }, { $span }`|
|`invite-check-count`|`… eine Einladung zum Treffen { $title }.`|
|`project-invite-subtitle`|`zum Projekt { $name } mit …`|
|`project-invite-check-count`|`… eine Einladung zum Projekt { $name }.`|
|`section-member-in`|`im Register { $section }`|
|`section-member-moves`|`wechselt aus dem Register { $section }`|
|`project-also-in`|`auch im Projekt { $names }`, `auch in den Projekten { $names }`|
|`project-link-question`|`Kommst du zum Treffen { $title }?`|
|`line-up-page-title`|`Mitwirkende im Projekt { $name }`|
|`line-up-nobody-text`|`Wer im Projekt { $names } mitwirkt, steht hier.`, `Wer in den Projekten { $names } mitwirkt, steht hier.`|
|`line-up-member-title`|`{ $name } im Projekt { $project }`|
|`line-up-member-stays`|`{ $name } bleibt am Treffen { $title }, denn { $name } wirkt auch im Projekt { $others } mit.`, `… auch in den Projekten { $others } mit.`|
|`taken-out-page-title`|`Mitwirkende am Treffen { $title }`|
|`notify-text`|`… die Einladung zum Treffen { $title }.`|
|`projects-preview-join`|`… Mitwirkenden im Projekt { $names } …`, `… Mitwirkende im Projekt { $names } …`, with several projects `… Mitwirkende in den Projekten { $names } …`|
|`projects-preview-join-both`, `projects-preview-join-several`|`… in den Projekten { $names } …` in every form|
|`join-check-opening`|`{ $title } kommt ins Projekt { $name }. …`|
|`join-check-entering`|`… im Projekt { $name } mit, …`|
|`join-check-asked`|`… nicht mehr am Treffen { $title } und ist im Projekt { $name } angefragt.`, for several members `sind`|
|`join-check-link`|`Sein Link zum Treffen { $title } …`, `Ihr Link zum Treffen { $title } …`|
|`join-check-from-line-up`|`Einer der Mitwirkenden im Projekt { $name }{ $cut } kommt zum Treffen { $title } dazu.`, `{ $count } Mitwirkende im Projekt { $name }{ $cut } kommen zum Treffen { $title } dazu.`|
|`join-check-changed`|`Am Treffen { $title } hat sich inzwischen etwas geändert. …`|
|`project-moved-gathering`|`{ $title } gehört jetzt zum Projekt { $name }.`|

"Mitwirkende im Projekt" follows `line-up-set-of`. "kommt dazu" follows `line-up-joins` and says that members are added, while "kommt zum Treffen" alone would say that they attend.

### Subjects keep the name behind a colon

`project-mail-reminder-subject` is the only subject that breaks the rule. The fixed word would make it longer, while a colon matches `reminder-mail-subject` and `project-mail-again-subject`.

### The number of projects goes to the catalog

The caller passes the number of joined names next to them, and the German text selects on it. It is called `count`, except in `projects-preview-join`, where `count` already counts members and the number is called `projects`. The form for one member of that text has only the singular, because one member of several named projects is in all of them, and then the other two texts apply. The English texts ignore it. Two texts per message were rejected, because each caller would then choose the grammar of one language.

`project-mail-reminder-preheader` already gets `count`. It has the forms `[one]`, `[2]` and a default, because with three gatherings and more only the first title follows the fixed word. So the letter stays as it is.

`cancellation-mail-body` and `cancellation-mail-body-without-place` read the same in German. Both stay, because English still names the places.

### A test holds the rule where the variable names it

A unit test in `server/src/localization.rs`, next to `no_text_exclaims`, reads the German catalog and fails when one of the variables `title`, `titles`, `names`, `project`, `section`, `location` or `places` stands directly behind a preposition or an article. These variables only hold names that the rule covers. It names the lines it found.

`name` is left out, because it also holds people, as in `invitation-resent`, and a list of exceptions would raise a false alarm with each new text about a person. `others` and `place` are left out, because each holds a number in another text. For these three the requirement alone holds the rule, and the pull request says so. Renaming `name` in both catalogs and at every caller was rejected as too much for this gain.

### Documentation and records

No section of `docs/arc42/` changes. Section 8 "Localization" says how catalogs work, and the wording of texts belongs to `openspec/specs/`. No decision here is about the architecture, so none needs a record.

## Risks / Trade-offs

- [A title that already says what it is reads twice, as in "zum Treffen Probentreffen"] → Accepted by the issue, because it stays correct.
- [A caller forgets the number of projects and one project reads in the plural] → The tests of each caller cover one and several projects in German.
- [Longer texts wrap earlier] → Each place already wraps long names of 100 characters.
