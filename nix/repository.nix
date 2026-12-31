{
  pkgs,
  tools,
  source,
  targets,
}:
let
  inherit (pkgs) lib;
in
{
  workflows =
    let
      workflowFiles = lib.fileset.toSource {
        root = ../.;
        fileset = ../.github;
      };
    in
    pkgs.runCommand "check-workflows"
      {
        meta.description = "Findings of zizmor in the GitHub workflows and the Dependabot configuration";
        nativeBuildInputs = [ tools.zizmor ];
      }
      ''
        zizmor --offline --no-progress ${workflowFiles}/.github
        touch $out
      '';

  workflowScripts =
    pkgs.runCommand "check-workflow-scripts"
      {
        meta.description = "Tests of the scripts in .github/scripts";
        nativeBuildInputs = [
          tools.nodejs_26
          tools.git
        ];
      }
      ''
        node --test ${../.github}/scripts/*.test.mjs
        touch $out
      '';

  nixFormatting =
    pkgs.runCommand "check-nix-formatting"
      {
        meta.description = "Formatting of every Nix file";
        nativeBuildInputs = [ tools.nixfmt ];
      }
      ''
        find ${source} -name '*.nix' -exec nixfmt --check {} +
        touch $out
      '';

  markdownLinks =
    pkgs.runCommand "check-markdown-links"
      {
        meta.description = "Whether every link between Markdown files resolves";
        nativeBuildInputs = [ tools.python3 ];
      }
      ''
        cd ${source}
        find . -name '*.md' -exec python3 dev/markdown_links.py {} +
        touch $out
      '';

  comments =
    pkgs.runCommand "check-comments"
      {
        meta.description = "Whether every file stays within the comment lines that dev/comments-baseline.json allows and whether every file it names exists";
        nativeBuildInputs = [ tools.python3 ];
      }
      ''
        cd ${source}
        python3 dev/comments.py
        touch $out
      '';

  structure =
    pkgs.runCommand "check-structure"
      {
        meta.description = "Whether the crates of the server keep the places, dependencies and borders of the building block view";
        nativeBuildInputs = [ tools.python3 ];
      }
      ''
        cd ${source}
        python3 dev/structure.py
        touch $out
      '';

  scriptTests =
    pkgs.runCommand "check-script-tests"
      {
        meta.description = "Tests of the scripts in dev and whether the NixOS module covers every setting of the configuration reference";
        nativeBuildInputs = [
          tools.python3
          tools.git
        ];
      }
      ''
        cp --recursive ${source} source
        chmod --recursive u+w source
        cd source
        export HOME=$TMPDIR
        python3 -B -m unittest discover --start-directory dev --pattern 'test_*.py'
        touch $out
      '';

  editorconfig =
    pkgs.runCommand "check-editorconfig"
      {
        meta.description = "Whether every file follows .editorconfig";
        nativeBuildInputs = [ tools.editorconfig-checker ];
      }
      ''
        cd ${source}
        editorconfig-checker
        touch $out
      '';

  targetDescriptions =
    let
      isDescribed = target: (target.meta.description or "") != "";
      undescribedOf =
        output: members:
        map (name: "${output}.${name}") (
          lib.attrNames (lib.filterAttrs (_: target: !isDescribed target) members)
        );
      undescribed = lib.concatLists (lib.mapAttrsToList undescribedOf targets);
    in
    pkgs.runCommand "check-target-descriptions"
      { meta.description = "Whether every check and package of the flake has a description"; }
      (
        if undescribed == [ ] then
          "touch $out"
        else
          ''
            printf '%s\n' ${lib.escapeShellArgs undescribed}
            echo "Each target above needs a meta.description, one sentence that says what it checks or contains."
            exit 1
          ''
      );
}
