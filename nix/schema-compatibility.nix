{
  pkgs,
  tools,
  version,
  source,
  serverTests,
  integrationTestArgsWith,
}:
let
  inherit (pkgs) lib;

  previousReleaseFile = ./previous-release.json;
  previousRelease =
    if builtins.pathExists previousReleaseFile then
      builtins.fromJSON (builtins.readFile previousReleaseFile)
    else
      null;

  testsOnSchema =
    {
      schema,
      skip ? [ ],
    }:
    let
      integrationTestArgs = integrationTestArgsWith tools.postgresql_17;
    in
    serverTests
      (
        integrationTestArgs
        // {
          preCheck = integrationTestArgs.preCheck + ''
            psql --dbname=template1 --no-psqlrc --quiet --single-transaction --set=ON_ERROR_STOP=1 --file=${schema}
          '';
        }
      )
      "-tests-on-schema"
      "cargoWithProfile test --locked --workspace --lib --bins -- integration:: ${
        lib.escapeShellArgs (
          lib.concatMap (name: [
            "--skip"
            name
          ]) ([ "own_schema::" ] ++ skip)
        )
      }";

  nextSchema =
    arguments:
    pkgs.runCommand "adunata-next-schema.sql" { nativeBuildInputs = [ tools.python3 ]; } ''
      mkdir --parents root/server
      ln --symbolic ${../server/migrations} root/server/migrations
      printf '[workspace.package]\nversion = "%s"\n' ${version} > root/server/Cargo.toml
      python3 ${../dev/next_schema.py} --root root --write $out ${arguments}
    '';
in
{
  inherit testsOnSchema;

  nextReleaseSchema = testsOnSchema { schema = nextSchema "--end-support"; };

  waitingMigrations =
    pkgs.runCommand "check-waiting-migrations" { nativeBuildInputs = [ tools.python3 ]; }
      ''
        cd ${source}
        python3 dev/next_schema.py
        touch $out
      '';
}
// lib.optionalAttrs (previousRelease != null) {
  previousReleaseTests =
    (builtins.getFlake "github:kammerchor-wernigerode/adunata/${previousRelease.commit}")
    .lib.testsOnSchema
      {
        inherit (pkgs.stdenv.hostPlatform) system;
        schema = nextSchema "--previous ${previousRelease.tag}";
        skip = previousRelease.skippedTests or [ ];
      };
}
