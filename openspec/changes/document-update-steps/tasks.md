# Tasks

## 1. Update steps in the installation guide

- [x] 1.1 In `docs/operating/installation.md`, replace the first sentence of the section Updates with the statement that an update keeps the settings and secrets and needs no backup, with a link to `backup.md` for an operator who wants one. Verify that the text neither asks for a backup nor recommends one.
- [x] 1.2 Add the list item for NixOS with the two commands and the text about `main` and tags from decision 5 of design.md. Verify it against the scenario "Update on NixOS".
- [x] 1.3 Add the list item for the container with the two commands and the text about `latest`, version tags, verified digests and a container without Compose from decision 6. Verify it against the scenario "Update of the container".
- [x] 1.4 Add the list item for the release binary with a link to download and verification under Release binary, the empty directory, what stays and what the unit replaces from decision 4 and after that the commands of decision 2. Verify that no command of the item names a path under `/etc/adunata/`. Then run its `tar`, `cp`, `diff` and `install` lines with the target paths moved below a scratch directory that holds a filled `etc/adunata`, with stand-in files in the archive, and verify that the files there are unchanged.
- [x] 1.5 Add the condition for a change from `main` to a release before the list and the paragraph about confirming the update after it, from decisions 7 and 8, and the text about new settings from decision 9. Verify them against the scenarios "Change from a commit on `main` to a release", "Confirmation of an update" and "Newer release with a new setting", and run the comparison with two commits of `main` in both orders.
- [x] 1.6 Verify with `git diff origin/main -- docs/operating/installation.md` that the rest of the section Updates and every heading of the page are unchanged, and that `python3 dev/markdown_links.py` prints nothing.
