{
  pkgs,
  tools,
  source,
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
    pkgs.runCommand "check-workflows" { nativeBuildInputs = [ tools.zizmor ]; } ''
      zizmor --offline --no-progress ${workflowFiles}/.github
      touch $out
    '';

  workflowScripts =
    pkgs.runCommand "check-workflow-scripts"
      {
        nativeBuildInputs = [
          tools.nodejs_26
          tools.git
        ];
      }
      ''
        node --test ${../.github}/scripts/*.test.mjs
        touch $out
      '';

  nixFormatting = pkgs.runCommand "check-nix-formatting" { nativeBuildInputs = [ tools.nixfmt ]; } ''
    find ${source} -name '*.nix' -exec nixfmt --check {} +
    touch $out
  '';

  markdownLinks = pkgs.runCommand "check-markdown-links" { nativeBuildInputs = [ tools.python3 ]; } ''
    cd ${source}
    find . -name '*.md' -exec python3 dev/markdown_links.py {} +
    touch $out
  '';

  comments = pkgs.runCommand "check-comments" { nativeBuildInputs = [ tools.python3 ]; } ''
    cd ${source}
    python3 dev/comments.py
    touch $out
  '';

  structure = pkgs.runCommand "check-structure" { nativeBuildInputs = [ tools.python3 ]; } ''
    cd ${source}
    python3 dev/structure.py
    touch $out
  '';

  scriptTests =
    pkgs.runCommand "check-script-tests"
      {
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
    pkgs.runCommand "check-editorconfig" { nativeBuildInputs = [ tools.editorconfig-checker ]; }
      ''
        cd ${source}
        editorconfig-checker
        touch $out
      '';
}
