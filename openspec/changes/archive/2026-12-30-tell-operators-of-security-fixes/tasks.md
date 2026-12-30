# Tasks

## 1. Installation guide

- [x] 1.1 In `docs/operating/installation.md`, add to the start of "Updates" how to learn of a release through "Watch", "Custom" and "Releases" on GitHub, also of one with a security fix, that the release notes name each fixed vulnerability and that the mail about a patch release can lack them. Verify against the scenarios of "Documented notice of a release" and that `SECURITY.md` is unchanged.
- [x] 1.2 In the section "SBOM", add the check with `osv-scanner scan source --lockfile adunata-x86_64-linux.cdx.json`, where the SBOM of the installed version is for archive, container and NixOS module, a command that copies it out of the running container, also without Compose, that a status other than 0 and 1 means a failed check, how to find the scope of a finding by name and version, that the file name keeps the ending `.cdx.json`, why a scan of the host does not replace the check and that the scanner skips the system packages of the image. Leave the paragraph on the scope as the only place for that fact. Verify against the scenarios of "Documented check of the SBOM" and, with network access, by running the command on the file of a published release, for example with `nix run nixpkgs#osv-scanner --` in place of `osv-scanner`.

## 2. Guide to releases

- [x] 2.1 In "Publish a release" of `docs/maintenance/releases.md`, say that the release notes name each fixed vulnerability under "Fixed vulnerabilities", what an entry names, how to find the entries for each kind of dependency that ships by comparing the new release with the previous one, with only the packages that ship and with patches of nixpkgs that keep the version, and that a stable release repeats those of its pre-releases. Put the text of a minor release into the message of the tag and add a step for a patch release that edits the notes right after the release is published. Verify against the scenarios of "Release notes name fixed vulnerabilities" and that no other sentence of the guide contradicts them.

## 3. Checks

- [x] 3.1 Run `python3 dev/markdown_links.py` and verify that it prints nothing.
