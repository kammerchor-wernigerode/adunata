# Tasks

## 1. License in the image

- [x] 1.1 Add a subtest "Image ships the license of Adunata" to `nix/test.nix`, directly after "Image ships the notices of its system packages", that compares `${release}/LICENSE` with `LICENSE` in the license directory of the mounted image through `cmp`. Verify that it stands inside the part of the script that has the image mounted and that the check fails without task 1.2 where a Linux builder is available
- [x] 1.2 Copy `LICENSE` from the root of the repository into `share/licenses` in `imageNotices` in `flake.nix`. Verify with `nix build .#checks.x86_64-linux.nixos` on Linux or `nix build .#vmChecks.nixos` on macOS with a Linux builder. Without a builder, verify that the flake evaluates and leave the run to CI
- [x] 1.3 Name the license text of Adunata where `docs/operating/installation.md` lists the content of `/share/licenses`, in the section "Container" and in the section "License notices". Verify that both sections match the content of the image and that `python3 dev/markdown_links.py` prints nothing
- [x] 1.4 Name the license text of Adunata in the sentence on `/share/licenses` in `docs/arc42/07-deployment-view.md`. Verify that `python3 dev/markdown_links.py` prints nothing
