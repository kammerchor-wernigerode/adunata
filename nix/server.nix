{
  pkgs,
  craneLib,
  tools,
  version,
  clientWithNotices,
}:
let
  inherit (pkgs) lib;

  cargoSources = lib.fileset.difference (craneLib.fileset.commonCargoSources ../server) (
    lib.fileset.unions [
      ../server/deny.toml
      ../server/about.toml
    ]
  );

  serverSource = lib.fileset.toSource {
    root = ../server;
    fileset = lib.fileset.unions [
      cargoSources
      (lib.fileset.difference ../server/migrations (
        lib.fileset.maybeMissing ../server/migrations/waiting
      ))
      ../server/locales
      ../server/src/member_export
      ../server/src/migration_patterns
    ];
  };
  serverArgs = {
    src = serverSource;
    strictDeps = true;
    meta.mainProgram = "adunata";
    preBuild = ''
      mkdir -p ../client
      ln -sfn ${clientWithNotices} ../client/dist
    '';
  };

  testServicesWith = postgresql: {
    postgresql = {
      package = postgresql;
      start = ''
        export PGDATA="$TMPDIR/pgdata" PGHOST="$TMPDIR/pgsocket" PGUSER=adunata PGDATABASE=postgres
        mkdir -p "$PGHOST"
        initdb --username="$PGUSER" --auth=trust --no-instructions >/dev/null
        pg_ctl start --wait --silent --options="-k $PGHOST -c listen_addresses="
        export ADNT_DATABASE_URL="postgres:///postgres?host=$PGHOST&user=$PGUSER"
      '';
      stop = "if pg_ctl status >/dev/null 2>&1; then pg_ctl stop --wait --silent; fi";
    };
    mailpit = {
      package = tools.mailpit;
      start = ''
        portAnswers() {
          (echo > "/dev/tcp/127.0.0.1/$1") 2>/dev/null
        }
        startMailpit() {
          export ADNT_SMTP_PORT=$((20000 + RANDOM)) MAILPIT_UI_PORT=$((20000 + RANDOM))
          [ "$ADNT_SMTP_PORT" -ne "$MAILPIT_UI_PORT" ] || return 1
          ! portAnswers "$ADNT_SMTP_PORT" && ! portAnswers "$MAILPIT_UI_PORT" || return 1
          mailpit --smtp "127.0.0.1:$ADNT_SMTP_PORT" --listen "127.0.0.1:$MAILPIT_UI_PORT" --quiet &
          mailpitPid=$!
          for _ in $(seq 100); do
            portAnswers "$ADNT_SMTP_PORT" && portAnswers "$MAILPIT_UI_PORT" && kill -0 "$mailpitPid" 2>/dev/null && return 0
            kill -0 "$mailpitPid" 2>/dev/null || return 1
            sleep 0.1
          done
          kill "$mailpitPid"
          return 1
        }
        for mailpitAttempt in $(seq 5); do
          startMailpit && break
          if [ "$mailpitAttempt" -eq 5 ]; then
            echo "Mailpit did not start on free ports after 5 attempts" >&2
            exit 1
          fi
        done
      '';
      stop = ''kill "''${mailpitPid:-}" 2>/dev/null || true'';
    };
  };
  withServices =
    postgresql: names:
    let
      services = lib.attrVals names (testServicesWith postgresql);
    in
    {
      __darwinAllowLocalNetworking = true;
      nativeCheckInputs = map (service: service.package) services;
      preCheck = ''
        stopTestServices() {
          :
          ${lib.concatMapStringsSep "\n" (service: service.stop) (lib.reverseList services)}
        }
        failureHooks+=(stopTestServices)
        ${lib.concatMapStringsSep "\n" (service: service.start) services}
      '';
      postCheck = "stopTestServices";
    };

  withoutClient = args: removeAttrs args [ "preBuild" ];
  cargoArtifacts = craneLib.buildDepsOnly (withoutClient serverArgs);
  serverArtifacts = craneLib.cargoBuild (
    serverArgs
    // {
      inherit cargoArtifacts;
      doCheck = false;
    }
  );
  server = craneLib.buildPackage (
    serverArgs
    // {
      cargoArtifacts = serverArtifacts;
      doCheck = false;
      meta = serverArgs.meta // {
        description = "Server with the embedded client and the license notices";
      };
    }
  );
  testArtifacts = craneLib.mkCargoDerivation (
    serverArgs
    // {
      cargoArtifacts = serverArtifacts;
      pnameSuffix = "-tests";
      buildPhaseCargoCommand = "cargoWithProfile test --locked --workspace --lib --bins --test startup --no-run";
    }
  );
  serverTests =
    args: suffix: command:
    craneLib.mkCargoDerivation (
      args
      // {
        cargoArtifacts = testArtifacts;
        pnameSuffix = suffix;
        buildPhaseCargoCommand = "";
        doCheck = true;
        checkPhaseCargoCommand = command;
        doInstallCargoArtifacts = false;
      }
    );

  contextTests = import ./context.nix {
    inherit (pkgs) lib;
    inherit craneLib serverSource;
    server = ../server;
    withServices = withServices tools.postgresql_17;
  };

  integrationTestArgsWith =
    postgresql:
    serverArgs
    // withServices postgresql [
      "postgresql"
      "mailpit"
    ]
    // {
      ADUNATA_OPENAPI_DOCUMENT = ../client/openapi.json;
      ADUNATA_CONFIGURATION_REFERENCE = ../docs/operating/configuration.md;
    };

  integrationTestsWith =
    postgresql: suffix:
    serverTests (integrationTestArgsWith postgresql) suffix ''
      cargoWithProfile test --locked --workspace --lib --bins -- integration::
      ADUNATA_TEST_BINARY=${server}/bin/adunata cargoWithProfile test --locked --test startup
    '';
in
{
  inherit server serverTests integrationTestArgsWith;

  planning = contextTests ../server/planning;

  clippy = craneLib.cargoClippy (
    serverArgs
    // {
      inherit cargoArtifacts;
      cargoClippyExtraArgs = "--workspace --all-targets";
      meta = serverArgs.meta // {
        description = "Clippy on every crate of the server and its tests";
      };
    }
  );

  rustFormatting = craneLib.cargoFmt {
    src = serverSource;
    meta.description = "Formatting of the Rust code";
  };

  rustDependencies = craneLib.cargoDeny {
    src = lib.fileset.toSource {
      root = ../server;
      fileset = craneLib.fileset.commonCargoSources ../server;
    };
    meta.description = "Whether every crate has an allowed license, a version requirement without wildcard and crates.io as its source";
  };

  serverUnitTests =
    lib.addMetaAttrs
      {
        description = "Unit tests of the server, without PostgreSQL and Mailpit";
      }
      (
        serverTests serverArgs "-unit-tests"
          "cargoWithProfile test --locked --workspace --lib --bins -- --skip integration::"
      );

  serverIntegrationTests = lib.addMetaAttrs {
    description = "Integration and startup tests of the server";
  } (integrationTestsWith tools.postgresql_17 "-integration-tests");

  oldestPostgresqlTests = lib.addMetaAttrs {
    description = "Integration and startup tests of the server on the oldest supported PostgreSQL";
  } (integrationTestsWith tools.postgresql_15 "-oldest-postgresql-tests");

  projectVersion =
    let
      lockedVersion =
        (lib.findFirst (crate: crate.name == "adunata") {
          version = "no version";
        } (fromTOML (builtins.readFile ../server/Cargo.lock)).package).version;
    in
    pkgs.runCommand "check-project-version"
      {
        meta.description = "Whether server/Cargo.toml and server/Cargo.lock name the same version, without build metadata";
      }
      (
        if lockedVersion != version then
          ''
            echo "server/Cargo.toml names version ${version} and server/Cargo.lock ${lockedVersion}. Set both to the same version."
            exit 1
          ''
        else if lib.hasInfix "+" version then
          ''
            echo "The version ${version} has build metadata, which an image tag cannot hold. Remove the part from +."
            exit 1
          ''
        else
          "touch $out"
      );
}
