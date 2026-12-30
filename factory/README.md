# Board of the software factory

`factory/bin/board` shows in a GitHub Project which issue comes before which. The list of issues on GitHub does not show that, because it names no blocking issue. The [software factory](../AGENTS.md#software-factory) itself runs without the board.

## Columns

The columns are the options of the field "Step". The first rule that fits decides.

|Column|Issues|
|-|-|
|Needs You|Their job waits for an answer, a decision or a merge|
|In factory|They have another open job|
|Factory Queue|They have the label `factory` and no open job|
|Needs Refinement|They have the label `needs-refinement`|
|Blocked|An open issue blocks them|
|Factory Candidates|Features that nothing blocks, and issues that nothing blocks and a feature waits for|
|Ready|All others, first bugs, then tasks, then issues with another type or none|

An issue with open sub-issues has no card, because its parts have one. It gets one while it is in the queue or has an open job. "Waits for" names the open issues that block an issue, and "Leads to" names the issues it blocks. Within a column the issues with the fewest steps before them come first. Among those the ones with the most issues behind them lead.

The script reads the type of an issue, its labels, its sub-issues and the relation "blocked by". So give each new issue one of the types Feature, Bug and Task.

## Factory Queue and its label

The column "Factory Queue" and the label `factory` follow each other. Moving a card into the column adds the label. Moving it out removes the label. A label that somebody sets or removes on the issue moves the card. When both changed since the last run, the label wins.

A running factory can start an issue as soon as it has the label. `sync` sets the label with the account it runs under, so whoever can edit the project can start a build. Give write access to the project only to people who may set labels in the repository. An organization can grant its members that access by default, so check the base role in the settings of the project.

- An issue with the label `needs-refinement` goes back when somebody moves it into the queue. Remove that label first.
- An issue with an open job stays in "Needs You" or "In factory" and keeps its label, wherever somebody moves it.
- A deleted or archived card comes back. The label stays as it is.
- Every other change by hand to the column of a card, to the order of the cards or to the two fields lasts until the next run.

## Usage

```
factory/bin/board plan        # print the order and the labels to change, write nothing
factory/bin/board sync        # write them
factory/bin/board self-check  # assert the rule for the queue
```

GitHub has no automation of its own that sets a label when a card moves. So `sync` has to run again and again, for example every minute with the scheduler of the operating system. It writes only what changed and prints nothing without a change, unless it runs in a terminal. A run ends at once while another one is at work.

The command needs:

- Python 3.10 or newer
- the [GitHub CLI](https://cli.github.com) `gh`, signed in with the scopes `repo` and `project` and with write access to the repository and to the project
- `gh` and `python3` on the `PATH`, which a scheduler often sets shorter than a shell does
- the folder `factory/jobs/` of the checkout where the factory runs, or its path in `FACTORY_JOBS`

`sync` remembers the label and the column of each issue in `adunata/board.json` below `$XDG_STATE_HOME`, by default `~/.local/state`. That is how it finds out what changed. Without this file the labels decide. Run `sync` on one machine only, because each one has its own memory.

## Changes to the project

The script finds the columns by the ids in `COLUMNS`. So you can rename, recolor and move a column in the project. After you delete one, `sync` stops until `COLUMNS` holds the id of its replacement. The names of the three fields have to stay.
