{
  description = "Adunata, a web application for choirs and instrumental ensembles to organize gatherings";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.11";
    crane.url = "github:ipetkov/crane/v0.24.0";
  };

  outputs =
    {
      self,
      nixpkgs,
      crane,
    }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});

      previousReleaseFile = ./nix/previous-release.json;
      previousRelease =
        if builtins.pathExists previousReleaseFile then
          builtins.fromJSON (builtins.readFile previousReleaseFile)
        else
          null;

      serverManifest = fromTOML (builtins.readFile ./server/Cargo.toml);
      inherit (serverManifest.workspace.package) version;

      nixpkgsOnlyLicenses = [
        "GPL-2.0-only"
        "GPL-2.0-or-later"
        "GPL-3.0-or-later"
        "LGPL-2.0-or-later"
        "LGPL-3.0-or-later"
        "PostgreSQL"
      ];

      nixpkgsShipsFixedPnpm = pkgs: pkgs.lib.versionAtLeast pkgs.pnpm.version "12.10.0";

      fixedPnpmBinaries = {
        x86_64-linux = {
          platform = "linux-x64-musl";
          hash = "sha512-zUBAx9QItglXuR1ds6BYCNi/K+jYzIshfOUZca8wrbarVv9l6dsck7YDTV5Lu/I5slG5+N83wo7txij9azzdnQ==";
        };
        aarch64-linux = {
          platform = "linux-arm64-musl";
          hash = "sha512-QLxTQdIv48YhEDVpqjjWPO1DHOalo0mHKf64yxwFpItf0M1oJS9+DdGj2OKB6g65ZIB9RAsImV4rOl66Zm/VqQ==";
        };
        aarch64-darwin = {
          platform = "darwin-arm64";
          hash = "sha512-TORKHG9GItCv7/14kQ6zZXSn/bygexOmhQGQnGHNVMjOZnIGO//3tgyXFJGYUhsVCst9F3JllzvWfFikxpE9HA==";
        };
      };

      fixedPnpm =
        pkgs:
        let
          binary = fixedPnpmBinaries.${pkgs.stdenv.hostPlatform.system};
        in
        pkgs.stdenvNoCC.mkDerivation (finalAttrs: {
          pname = "pnpm";
          version = "12.29.0";
          src = pkgs.fetchurl {
            url = "https://registry.npmjs.org/@pnpm/exe.${binary.platform}/-/exe.${binary.platform}-${finalAttrs.version}.tgz";
            inherit (binary) hash;
          };
          installPhase = "install -D pnpm $out/bin/pnpm";
          dontFixup = true;
          passthru = { inherit (pkgs.pnpm) nodejs-slim; };
          meta = {
            license = [
              pkgs.lib.licenses.mit
              pkgs.lib.licenses.bsd2
            ];
            mainProgram = "pnpm";
          };
        });

      pnpmOf =
        pkgs:
        if nixpkgsShipsFixedPnpm pkgs || !fixedPnpmBinaries ? ${pkgs.stdenv.hostPlatform.system} then
          pkgs.pnpm
        else
          fixedPnpm pkgs;

      toolsOf = pkgs: {
        inherit (pkgs)
          binutils
          cargo
          cargo-about
          cargo-deny
          clippy
          editorconfig-checker
          git
          mailpit
          nixfmt
          nodejs_26
          openssl
          patchelf
          postgresql_15
          postgresql_17
          python3
          rust-analyzer
          rustc
          rustfmt
          sccache
          skopeo
          zizmor
          ;
        inherit (pkgs.python3Packages) cyclonedx-python-lib;
        pnpm = pnpmOf pkgs;
        rustc-prebuilt = pkgs.rust.packages.prebuilt.rustc;
      };

      build =
        pkgs:
        let
          craneLib = crane.mkLib pkgs;
          tools = toolsOf pkgs;
          clientSourceOf =
            files:
            pkgs.lib.fileset.toSource {
              root = ./.;
              fileset = pkgs.lib.fileset.intersection (pkgs.lib.fileset.gitTracked ./.) files;
            };
          clientFiles = pkgs.lib.fileset.union ./client ./server/locales;
          clientTestFiles = pkgs.lib.fileset.unions [
            (pkgs.lib.fileset.fileFilter (file: pkgs.lib.hasInfix ".test." file.name) ./client)
            ./client/e2e
            ./client/playwright.config.ts
            ./client/src/api/generated/api.faker.ts
            ./client/src/api/generated/api.msw.ts
            ./client/src/l10n/testing.tsx
            ./client/src/testing
          ];
          clientSource = clientSourceOf clientFiles;

          pnpmFetcherVersion = 5;

          pnpmDepsInputsDigest = builtins.substring 0 8 (
            builtins.hashString "sha256" (
              builtins.readFile ./client/pnpm-lock.yaml
              + builtins.readFile ./client/pnpm-workspace.yaml
              + tools.pnpm.version
              + toString pnpmFetcherVersion
            )
          );

          pnpmDeps = pkgs.fetchPnpmDeps {
            pname = "adunata-client-${pnpmDepsInputsDigest}";
            src = clientSource;
            sourceRoot = "source/client";
            inherit (tools) pnpm;
            fetcherVersion = pnpmFetcherVersion;
            hash = pkgs.lib.trim (builtins.readFile ./client/pnpm-deps.hash);
          };

          clientPackage =
            args:
            pkgs.stdenv.mkDerivation (
              {
                pname = "adunata-client";
                inherit version;
                src = clientSource;
                sourceRoot = "source/client";
                nativeBuildInputs = [
                  tools.nodejs_26
                  tools.pnpm
                  pkgs.pnpmConfigHook
                ];
                inherit pnpmDeps;
                buildPhase = "pnpm run build";
              }
              // args
            );

          setTsgolintInterpreter = ''
            tsgolint=$(node --print "require('node:module').createRequire(require.resolve('oxlint-tsgolint/package.json')).resolve('@oxlint-tsgolint/' + process.platform + '-' + process.arch + '/tsgolint')")
            if patchelf --print-interpreter "$tsgolint"; then
              patchelf --set-interpreter ${pkgs.stdenv.cc.bintools.dynamicLinker} "$tsgolint"
            fi
          '';

          client = clientPackage {
            src = clientSourceOf (pkgs.lib.fileset.difference clientFiles clientTestFiles);
            outputs = [
              "out"
              "bundledPackages"
            ];
            installPhase = ''
              cp -r dist $out
              cp node_modules/.bundled-packages.json $bundledPackages
            '';
          };

          cargoSources = pkgs.lib.fileset.difference (craneLib.fileset.commonCargoSources ./server) (
            pkgs.lib.fileset.unions [
              ./server/deny.toml
              ./server/about.toml
            ]
          );

          cargoAbout =
            suffix: arguments: file:
            craneLib.mkCargoDerivation {
              src = pkgs.lib.fileset.toSource {
                root = ./server;
                fileset = pkgs.lib.fileset.unions [
                  (pkgs.lib.fileset.fileFilter (file: file.name == "Cargo.toml") ./server)
                  ./server/Cargo.lock
                  ./server/about.toml
                  ./server/about.hbs
                ];
              };
              postPatch = ''
                mkdir src && touch src/main.rs
                for manifest in */Cargo.toml */*/Cargo.toml; do
                  mkdir -p "''${manifest%Cargo.toml}src" && touch "''${manifest%Cargo.toml}src/lib.rs"
                done
              '';
              pnameSuffix = suffix;
              cargoArtifacts = null;
              doInstallCargoArtifacts = false;
              nativeBuildInputs = [ tools.cargo-about ];
              buildPhaseCargoCommand = "cargo about generate --frozen --fail ${arguments} --output-file ${file}";
              installPhaseCommand = "install -D ${file} $out/${file}";
            };

          crateNotices = cargoAbout "-crate-notices" "about.hbs" "licenses.txt";
          crateList =
            cargoAbout "-crate-list" "--format json --target ${pkgs.stdenv.hostPlatform.rust.rustcTarget}"
              "crates.json";

          clientPackageList =
            pkgs.runCommand "adunata-client-package-list" { nativeBuildInputs = [ tools.pnpm ]; }
              ''
                cp ${./client/package.json} package.json
                cp ${./client/pnpm-lock.yaml} pnpm-lock.yaml
                cp ${./client/pnpm-workspace.yaml} pnpm-workspace.yaml
                export HOME=$TMPDIR
                pnpm sbom --lockfile-only --sbom-format cyclonedx --sbom-spec-version 1.6 > $out
              '';

          sbomWith =
            arguments:
            pkgs.runCommand "adunata-sbom" { nativeBuildInputs = [ tools.python3 ]; } ''
              python3 ${./dev/sbom.py} --version ${version} --license ${serverManifest.workspace.package.license} --crates ${crateList}/crates.json --client ${clientPackageList} --bundled ${client.bundledPackages} ${arguments} > $out
            '';
          archiveSbom = sbomWith "";
          imageSbom = sbomWith "--image-packages ${
            pkgs.writeText "adunata-image-packages.json" (
              builtins.toJSON (
                map (entry: {
                  inherit (entry) name;
                  version = versionOf entry;
                  licenses = licenseIdsOf entry;
                  cpe = entry.cpe or (entry.package.meta.identifiers.cpe or null);
                }) imagePackages
              )
            )
          }";

          sbom =
            pkgs.runCommand "check-sbom"
              {
                nativeBuildInputs = [
                  (tools.python3.withPackages (
                    _:
                    [
                      tools.cyclonedx-python-lib
                    ]
                    ++ tools.cyclonedx-python-lib.optional-dependencies.json-validation
                  ))
                ];
              }
              ''
                python3 ${./dev/validate_sbom.py} ${archiveSbom} ${imageSbom}
                touch $out
              '';

          clientWithNotices = pkgs.runCommand "adunata-client-with-notices" { } ''
            cp -r ${client} $out
            chmod -R u+w $out
            cat ${crateNotices}/licenses.txt >> $out/licenses.txt
            printf '\nThe binary was built with Rust %s. licenses-rust.html next to this file holds the copyright notices of its standard library.\n' ${tools.rustc.version} >> $out/licenses.txt
            cp ${rustStandardLibraryNotices} $out/licenses-rust.html
          '';

          rustStandardLibraryNotices = "${tools.rustc-prebuilt.unwrapped}/share/doc/rust/COPYRIGHT-library.html";

          serverSource = pkgs.lib.fileset.toSource {
            root = ./server;
            fileset = pkgs.lib.fileset.unions [
              cargoSources
              (pkgs.lib.fileset.difference ./server/migrations (
                pkgs.lib.fileset.maybeMissing ./server/migrations/waiting
              ))
              ./server/locales
              ./server/src/member_export
              ./server/src/migration_patterns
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
              services = pkgs.lib.attrVals names (testServicesWith postgresql);
            in
            {
              # The tests bind PostgreSQL and Mailpit to the loopback address, which the macOS sandbox forbids otherwise.
              __darwinAllowLocalNetworking = true;
              nativeCheckInputs = map (service: service.package) services;
              preCheck = ''
                stopTestServices() {
                  :
                  ${pkgs.lib.concatMapStringsSep "\n" (service: service.stop) (pkgs.lib.reverseList services)}
                }
                failureHooks+=(stopTestServices)
                ${pkgs.lib.concatMapStringsSep "\n" (service: service.start) services}
              '';
              postCheck = "stopTestServices";
            };
          # Dependencies compile without the client, so a change to the client keeps them cached.
          forDependencies = args: removeAttrs args [ "preBuild" ];
          cargoArtifacts = craneLib.buildDepsOnly (forDependencies serverArgs);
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

          contextTests = import ./nix/context.nix {
            inherit (pkgs) lib;
            inherit craneLib serverSource;
            server = ./server;
            withServices = withServices tools.postgresql_17;
          };
          planning = contextTests ./server/planning;

          integrationTestArgsWith =
            postgresql:
            serverArgs
            // withServices postgresql [
              "postgresql"
              "mailpit"
            ]
            // {
              ADUNATA_OPENAPI_DOCUMENT = ./client/openapi.json;
              ADUNATA_CONFIGURATION_REFERENCE = ./docs/operating/configuration.md;
            };

          integrationTestsWith =
            postgresql: suffix:
            serverTests (integrationTestArgsWith postgresql) suffix ''
              cargoWithProfile test --locked --workspace --lib --bins -- integration::
              ADUNATA_TEST_BINARY=${server}/bin/adunata cargoWithProfile test --locked --test startup
            '';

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
                pkgs.lib.escapeShellArgs (
                  pkgs.lib.concatMap (name: [
                    "--skip"
                    name
                  ]) ([ "own_schema::" ] ++ skip)
                )
              }";

          nextSchema =
            arguments:
            pkgs.runCommand "adunata-next-schema.sql" { nativeBuildInputs = [ tools.python3 ]; } ''
              mkdir --parents root/server
              ln --symbolic ${./server/migrations} root/server/migrations
              printf '[workspace.package]\nversion = "%s"\n' ${version} > root/server/Cargo.toml
              python3 ${./dev/next_schema.py} --root root --write $out ${arguments}
            '';

          system = pkgs.stdenv.hostPlatform.system;

          release = pkgs.runCommand "adunata-release-${system}" { nativeBuildInputs = [ tools.patchelf ]; } ''
            mkdir $out
            cp ${server}/bin/adunata $out/adunata
            chmod u+w $out/adunata
            patchelf --set-interpreter /${pkgs.stdenv.hostPlatform.libDir}/${builtins.baseNameOf pkgs.stdenv.cc.bintools.dynamicLinker} --remove-rpath $out/adunata
            cp ${./deploy/systemd/adunata.service} $out/adunata.service
            cp ${./deploy/systemd/adunata.env.example} $out/adunata.env.example
            cp ${./LICENSE} $out/LICENSE
            cp ${clientWithNotices}/licenses.txt ${clientWithNotices}/licenses-rust.html $out/
            cp ${archiveSbom} $out/sbom.cdx.json
          '';

          releaseArchive = pkgs.runCommand "adunata-release-archive-${system}" { } ''
            mkdir $out
            archive=$out/adunata-${system}.tar.gz
            (cd ${release} && export LC_ALL=C && tar --create --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 --format=gnu -- *) | gzip --no-name --best > $archive
            cp ${archiveSbom} $out/adunata-${system}.cdx.json
            cd $out
            for file in adunata-${system}.tar.gz adunata-${system}.cdx.json; do
              sha256sum $file > $file.sha256
            done
          '';

          releaseLinkage =
            pkgs.runCommand "check-release-linkage" { nativeBuildInputs = [ tools.binutils ]; }
              ''
                binary=${release}/adunata
                readelf --dynamic $binary > dynamic
                if grep --extended-regexp 'RPATH|RUNPATH' dynamic; then
                  echo "The release binary must find its libraries on the distribution, not in the Nix store."
                  exit 1
                fi
                libraries=$(grep --only-matching 'Shared library: \[[^]]*\]' dynamic | grep --invert-match ld-linux | sed 's/.*\[\(.*\)\]/\1/' | sort | xargs)
                echo "Libraries: $libraries"
                if [ "$libraries" != "libc.so.6 libgcc_s.so.1 libm.so.6" ]; then
                  echo "The release binary may only need glibc and libgcc_s, which every supported distribution ships."
                  exit 1
                fi
                for need in $(readelf --version-info $binary | sed --quiet '/Version needs/,$p' | grep --only-matching 'Name: [^ ]*' | cut --delimiter=' ' --fields=2 | sort --unique); do
                  case $need in
                    GLIBC_[0-9]*) newest=GLIBC_2.34 ;;
                    GCC_[0-9]*) newest=GCC_4.2.0 ;;
                    *) echo "The release binary needs $need, which the supported distributions may lack."; exit 1 ;;
                  esac
                  if [ "$(printf '%s\n' "$need" "$newest" | sort --version-sort | tail -1)" != "$newest" ]; then
                    echo "The release binary needs $need, newer than the supported $newest."
                    exit 1
                  fi
                done
                touch $out
              '';

          imagePackages = [
            {
              name = "glibc";
              package = pkgs.glibc;
              licenseFiles = [
                "LGPL-2.1.txt"
                "GPL-2.0.txt"
                "glibc-LICENSES.txt"
              ];
            }
            {
              name = "gcc";
              package = pkgs.stdenv.cc.cc;
              license = "GPL-3.0-or-later WITH GCC-exception-3.1";
              licenseFiles = [
                "GPL-3.0.txt"
                "GCC-exception-3.1.txt"
              ];
            }
            {
              name = "xgcc";
              package = pkgs.stdenv.cc.cc;
              cpe = null;
              license = "GPL-3.0-or-later WITH GCC-exception-3.1";
              licenseFiles = [
                "GPL-3.0.txt"
                "GCC-exception-3.1.txt"
              ];
            }
            {
              name = "libidn2";
              package = pkgs.libidn2;
              licenseFiles = [
                "LGPL-3.0.txt"
                "GPL-3.0.txt"
                "GPL-2.0.txt"
              ];
              source = {
                version = "2.3.8";
                url = "https://ftp.gnu.org/gnu/libidn/libidn2-2.3.8.tar.gz";
                outputHash = "sha256-9VeRG/YXFiHh9y/zX1sYJbs1tS7UUyXc3ukx5dPAeHo=";
              };
            }
            {
              name = "libunistring";
              package = pkgs.libunistring;
              licenseFiles = [
                "LGPL-3.0.txt"
                "GPL-3.0.txt"
              ];
            }
            {
              name = "nss-cacert";
              package = pkgs.cacert;
              licenseFiles = [ "MPL-2.0.txt" ];
            }
          ];

          versionOf = entry: (builtins.parseDrvName entry.package.name).version;
          licenseIdsOf =
            entry:
            if entry ? license then
              [ entry.license ]
            else
              map pkgs.lib.licenses.toSPDX (pkgs.lib.toList entry.package.meta.license);

          imagePackageNotice =
            entry:
            let
              source = entry.source or entry.package.src;
              url = source.url or (builtins.head source.urls);
            in
            assert pkgs.lib.assertMsg ((source.version or (versionOf entry)) == versionOf entry)
              "The source of ${entry.name} in imagePackages names version ${source.version or ""}, but the image contains ${versionOf entry}. Update url, outputHash and version of the source.";
            ''
              mkdir -p "$dir/${entry.name}"
              ${pkgs.lib.concatMapStrings (file: ''
                cp ${./nix/licenses}/${file} "$dir/${entry.name}/"
              '') entry.licenseFiles}
              cat > "$dir/${entry.name}/SOURCE" <<'EOF'
              Package: ${entry.name} ${versionOf entry}
              Licenses: ${pkgs.lib.concatStringsSep ", " (licenseIdsOf entry)}
              Built by nixpkgs revision ${nixpkgs.rev} from the source
              ${url}
              with the hash ${source.outputHash}.
              The revision of nixpkgs names every patch applied to that source.
              EOF
            '';

          imageNotices = pkgs.runCommand "adunata-image-notices" { } ''
            dir=$out/share/licenses
            mkdir -p "$dir"
            cp ${clientWithNotices}/licenses.txt ${clientWithNotices}/licenses-rust.html "$dir/"
            cp ${./LICENSE} "$dir/LICENSE"
            cp ${imageSbom} "$dir/sbom.cdx.json"
            ${pkgs.lib.concatMapStrings imagePackageNotice imagePackages}
          '';

          imageRoots = [
            server
            pkgs.cacert
          ];

          imageClosure =
            pkgs.runCommand "check-image-closure"
              {
                closure = pkgs.closureInfo { rootPaths = imageRoots; };
                expected = pkgs.lib.concatMapStrings (entry: "${entry.name}-${versionOf entry}\n") imagePackages;
              }
              ''
                sed --regexp-extended 's|^/nix/store/[a-z0-9]+-||; s/^(.*-[0-9][^-]*)-[a-z]+$/\1/' $closure/store-paths \
                  | grep --invert-match '^adunata-' | sort --unique > actual
                printf '%s' "$expected" | sort --unique > expected
                if ! diff expected actual; then
                  echo "The packages from nixpkgs in the image differ from imagePackages in flake.nix. Lines with > are in the image without an entry, lines with < are entries that the image no longer contains."
                  exit 1
                fi
                touch $out
              '';

          image = pkgs.dockerTools.buildLayeredImage {
            name = "adunata";
            tag = "latest";
            extraCommands = ''
              mkdir share
              cp --recursive ${imageNotices}/share/licenses share/licenses
              chmod --recursive u+w share/licenses
            '';
            config = {
              Cmd = [
                "adunata"
                "serve"
              ];
              Env = [
                "ADNT_HTTP_LISTEN_ADDRESS=0.0.0.0:8080"
                "PATH=${server}/bin"
                "SSL_CERT_FILE=${pkgs.cacert}/etc/ssl/certs/ca-bundle.crt"
              ];
              ExposedPorts."8080/tcp" = { };
              User = "65534:65534";
            };
          };
        in
        {
          inherit
            client
            server
            release
            releaseArchive
            releaseLinkage
            image
            imageClosure
            imagePackages
            imageSbom
            sbom
            planning
            testsOnSchema
            nextSchema
            ;

          clippy = craneLib.cargoClippy (
            serverArgs
            // {
              inherit cargoArtifacts;
              cargoClippyExtraArgs = "--workspace --all-targets";
            }
          );

          rustFormatting = craneLib.cargoFmt { src = serverSource; };

          rustDependencies = craneLib.cargoDeny {
            src = pkgs.lib.fileset.toSource {
              root = ./server;
              fileset = craneLib.fileset.commonCargoSources ./server;
            };
          };

          serverUnitTests =
            serverTests serverArgs "-unit-tests"
              "cargoWithProfile test --locked --workspace --lib --bins -- --skip integration::";

          serverIntegrationTests = integrationTestsWith tools.postgresql_17 "-integration-tests";

          oldestPostgresqlTests = integrationTestsWith tools.postgresql_15 "-oldest-postgresql-tests";

          nextReleaseSchema = testsOnSchema { schema = nextSchema "--end-support"; };

          contract = clientPackage {
            pname = "adunata-contract";
            buildPhase = "sh scripts/check-generated.sh";
            installPhase = "touch $out";
          };

          clientUnitTests = clientPackage {
            pname = "adunata-client-unit-tests";
            buildPhase = "pnpm test";
            installPhase = "touch $out";
          };

          clientIntegrationTests = clientPackage {
            pname = "adunata-client-integration-tests";
            buildPhase = "pnpm run test:integration";
            installPhase = "touch $out";
          };

          clientLicenses = clientPackage {
            pname = "adunata-client-licenses";
            src = clientSourceOf (pkgs.lib.fileset.union clientFiles ./server/deny.toml);
            buildPhase = "pnpm run lint:licenses";
            installPhase = "touch $out";
          };

          clientPeers = clientPackage {
            pname = "adunata-client-peers";
            buildPhase = "pnpm run lint:peers";
            installPhase = "touch $out";
          };

          clientTypes = clientPackage {
            pname = "adunata-client-types";
            buildPhase = "pnpm exec tsc -b";
            installPhase = "touch $out";
          };

          clientLint = clientPackage {
            pname = "adunata-client-lint";
            buildPhase = ''
              ${pkgs.lib.optionalString pkgs.stdenv.hostPlatform.isLinux setTsgolintInterpreter}
              pnpm run lint
            '';
            installPhase = "touch $out";
          };
        };

      vmTest =
        pkgs: built:
        import ./nix/test.nix {
          inherit pkgs toolsOf;
          inherit (built) release releaseArchive image;
          module = self.nixosModules.default;
        };
    in
    {
      formatter = forAllSystems (pkgs: (toolsOf pkgs).nixfmt);

      packages = forAllSystems (
        pkgs:
        let
          built = build pkgs;
        in
        {
          default = built.server;
        }
        // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
          inherit (built)
            release
            releaseArchive
            image
            imageSbom
            ;
        }
      );

      lib.testsOnSchema =
        { system, ... }@args:
        (build nixpkgs.legacyPackages.${system}).testsOnSchema (removeAttrs args [ "system" ]);

      nixosModules.default = import ./nix/module.nix (pkgs: (build pkgs).server);

      checks = forAllSystems (
        pkgs:
        let
          built = build pkgs;
          builtForLinux =
            build
              nixpkgs.legacyPackages.${
                builtins.replaceStrings [ "darwin" ] [ "linux" ] pkgs.stdenv.hostPlatform.system
              };
          tools = toolsOf pkgs;
        in
        let
          lintChecks = {
            inherit (built)
              clippy
              rustFormatting
              rustDependencies
              clientLint
              clientTypes
              ;

            rustToolchain = pkgs.runCommand "check-rust-toolchain" { nativeBuildInputs = [ tools.rustc ]; } ''
              pinned=$(sed --quiet 's/^channel = "\(.*\)"$/\1/p' ${./server/rust-toolchain.toml})
              if [ "$(rustc --version | cut --delimiter=' ' --fields=2)" != "$pinned" ]; then
                echo "server/rust-toolchain.toml pins Rust $pinned, but nixpkgs ships $(rustc --version). Set the channel to the version of nixpkgs."
                exit 1
              fi
              touch $out
            '';

            editorconfigCheckerVersion = pkgs.runCommand "check-editorconfig-checker-version" { } ''
              pinned=$(sed --quiet 's/.*EC_VERSION=v\([0-9.]*\) .*/\1/p' ${./client/package.json})
              if [ "$pinned" != "${tools.editorconfig-checker.version}" ]; then
                echo "pnpm run lint:editorconfig pins editorconfig-checker $pinned, but nixpkgs ships ${tools.editorconfig-checker.version}. Set EC_VERSION in client/package.json to the version of nixpkgs."
                exit 1
              fi
              touch $out
            '';

            pnpmVersion =
              let
                pinned =
                  (builtins.fromJSON (builtins.readFile ./client/package.json)).packageManager or "no version";
              in
              pkgs.runCommand "check-pnpm-version" { } (
                if nixpkgsShipsFixedPnpm pkgs then
                  ''
                    echo "nixpkgs ships the fixed pnpm ${pkgs.pnpm.version}. Remove nixpkgsShipsFixedPnpm with its branch in this check, fixedPnpmBinaries, fixedPnpm and pnpmOf from flake.nix and use the pnpm of nixpkgs. Set packageManager in client/package.json to pnpm@${pkgs.pnpm.version}, run pnpm install --lockfile-only in client/ and write the hash that the build names to client/pnpm-deps.hash."
                    exit 1
                  ''
                else if pinned == "pnpm@${tools.pnpm.version}" then
                  "touch $out"
                else
                  ''
                    echo "packageManager in client/package.json pins ${pinned}, but the flake uses pnpm ${tools.pnpm.version}. Set packageManager to pnpm@${tools.pnpm.version}."
                    exit 1
                  ''
              );

            inherit (built) clientLicenses clientPeers;

            projectVersion =
              let
                lockedVersion =
                  (pkgs.lib.findFirst (crate: crate.name == "adunata") {
                    version = "no version";
                  } (fromTOML (builtins.readFile ./server/Cargo.lock)).package).version;
              in
              pkgs.runCommand "check-project-version" { } (
                if lockedVersion != version then
                  ''
                    echo "server/Cargo.toml names version ${version} and server/Cargo.lock ${lockedVersion}. Set both to the same version."
                    exit 1
                  ''
                else if pkgs.lib.hasInfix "+" version then
                  ''
                    echo "The version ${version} has build metadata, which an image tag cannot hold. Remove the part from +."
                    exit 1
                  ''
                else
                  "touch $out"
              );

            cargoDenyVersion = pkgs.runCommand "check-cargo-deny-version" { } ''
              pinned=$(sed --quiet 's/.*cargo-deny@\([0-9.]*\).*/\1/p' ${./CONTRIBUTING.md})
              if [ "$pinned" != "${tools.cargo-deny.version}" ]; then
                echo "CONTRIBUTING.md pins cargo-deny $pinned, but nixpkgs ships ${tools.cargo-deny.version}. Set the version in CONTRIBUTING.md to the version of nixpkgs."
                exit 1
              fi
              touch $out
            '';

            workflows =
              let
                source = pkgs.lib.fileset.toSource {
                  root = ./.;
                  fileset = ./.github;
                };
              in
              pkgs.runCommand "check-workflows" { nativeBuildInputs = [ tools.zizmor ]; } ''
                zizmor --offline --no-progress ${source}/.github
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
                  node --test ${./.github}/scripts/*.test.mjs
                  touch $out
                '';

            cargoAboutVersion = pkgs.runCommand "check-cargo-about-version" { } ''
              pinned=$(sed --quiet 's/.*cargo-about@\([0-9.]*\).*/\1/p' ${./CONTRIBUTING.md})
              if [ "$pinned" != "${tools.cargo-about.version}" ]; then
                echo "CONTRIBUTING.md pins cargo-about $pinned, but nixpkgs ships ${tools.cargo-about.version}. Set the version in CONTRIBUTING.md to the version of nixpkgs."
                exit 1
              fi
              touch $out
            '';

            rustStandardLibraryNoticesVersion =
              pkgs.runCommand "check-rust-standard-library-notices-version" { }
                (
                  if tools.rustc-prebuilt.version == tools.rustc.version then
                    "touch $out"
                  else
                    ''
                      echo "The notices of the Rust standard library come from the prebuilt rustc ${tools.rustc-prebuilt.version}, but the server is built with Rust ${tools.rustc.version}. Take COPYRIGHT-library.html of the release of Rust ${tools.rustc.version} instead."
                      exit 1
                    ''
                );

            crateNoticeLicenses =
              let
                allowed =
                  file: key:
                  pkgs.lib.sort pkgs.lib.lessThan (pkgs.lib.attrByPath key [ ] (fromTOML (builtins.readFile file)));
              in
              pkgs.runCommand "check-crate-notice-licenses" { } (
                if
                  allowed ./server/about.toml [ "accepted" ] == allowed ./server/deny.toml [
                    "licenses"
                    "allow"
                  ]
                then
                  "touch $out"
                else
                  ''
                    echo "accepted in server/about.toml differs from licenses.allow in server/deny.toml. Keep both lists equal."
                    exit 1
                  ''
              );

            toolLicenses =
              let
                allowed = (fromTOML (builtins.readFile ./server/deny.toml)).licenses.allow ++ nixpkgsOnlyLicenses;
                packages = builtins.attrValues tools ++ map (entry: entry.package) builtForLinux.imagePackages;
                isAllowed = license: builtins.elem (license.spdxId or null) allowed;
                problemsOf =
                  package:
                  let
                    licenses = pkgs.lib.toList (package.meta.license or [ ]);
                  in
                  if licenses == [ ] then
                    [ "${package.name} declares no license" ]
                  else
                    pkgs.lib.concatMap (
                      license:
                      if pkgs.lib.licenses.evaluateProperty isAllowed true license then
                        [ ]
                      else
                        [ "${package.name} is under ${pkgs.lib.licenses.toSPDX license}, which no allowed list names" ]
                    ) licenses;
                problems = pkgs.lib.concatMap problemsOf packages;
              in
              pkgs.runCommand "check-tool-licenses" { } (
                if problems == [ ] then
                  "touch $out"
                else
                  ''
                    printf '%s\n' ${pkgs.lib.escapeShellArgs problems}
                    echo "Every tool from nixpkgs needs a license from server/deny.toml or from nixpkgsOnlyLicenses in flake.nix."
                    exit 1
                  ''
              );

            nixFormatting = pkgs.runCommand "check-nix-formatting" { nativeBuildInputs = [ tools.nixfmt ]; } ''
              find ${self} -name '*.nix' -exec nixfmt --check {} +
              touch $out
            '';

            markdownLinks = pkgs.runCommand "check-markdown-links" { nativeBuildInputs = [ tools.python3 ]; } ''
              cd ${self}
              find . -name '*.md' -exec python3 dev/markdown_links.py {} +
              touch $out
            '';

            comments = pkgs.runCommand "check-comments" { nativeBuildInputs = [ tools.python3 ]; } ''
              cd ${self}
              python3 dev/comments.py
              touch $out
            '';

            structure = pkgs.runCommand "check-structure" { nativeBuildInputs = [ tools.python3 ]; } ''
              cd ${self}
              python3 dev/structure.py
              touch $out
            '';

            waitingMigrations =
              pkgs.runCommand "check-waiting-migrations" { nativeBuildInputs = [ tools.python3 ]; }
                ''
                  cd ${self}
                  python3 dev/next_schema.py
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
                  cp --recursive ${self} source
                  chmod --recursive u+w source
                  cd source
                  export HOME=$TMPDIR
                  python3 -B -m unittest discover --start-directory dev --pattern 'test_*.py'
                  touch $out
                '';

            editorconfig =
              pkgs.runCommand "check-editorconfig" { nativeBuildInputs = [ tools.editorconfig-checker ]; }
                ''
                  cd ${self}
                  editorconfig-checker
                  touch $out
                '';
          };
          buildChecks = {
            inherit (built) server;
          }
          // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
            inherit (built) releaseLinkage imageClosure sbom;
          };
          testChecks = { inherit (built) serverUnitTests clientUnitTests; };
          integrationChecks = {
            inherit (built)
              serverIntegrationTests
              oldestPostgresqlTests
              nextReleaseSchema
              clientIntegrationTests
              contract
              ;
          }
          // pkgs.lib.optionalAttrs (previousRelease != null) {
            previousReleaseTests =
              (builtins.getFlake "github:kammerchor-wernigerode/adunata/${previousRelease.commit}")
              .lib.testsOnSchema
                {
                  inherit (pkgs.stdenv.hostPlatform) system;
                  schema = built.nextSchema "--previous ${previousRelease.tag}";
                  skip = previousRelease.skippedTests or [ ];
                };
          };

          quick = pkgs.linkFarm "quick" {
            inherit (lintChecks)
              cargoAboutVersion
              cargoDenyVersion
              comments
              editorconfig
              markdownLinks
              nixFormatting
              scriptTests
              structure
              waitingMigrations
              workflows
              ;
          };
          lint = pkgs.linkFarm "lint" lintChecks;
          build = pkgs.linkFarm "build" ({ inherit lint; } // buildChecks);
          test = pkgs.linkFarm "test" ({ inherit build; } // testChecks);
          integration = pkgs.linkFarm "integration" ({ inherit test; } // integrationChecks);
        in
        lintChecks
        // buildChecks
        // testChecks
        // integrationChecks
        // {
          inherit (built) planning;
          inherit
            quick
            lint
            build
            test
            integration
            ;
        }
        // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux rec {
          nixosVmTest = vmTest pkgs built;
          nixos = pkgs.linkFarm "nixos" {
            inherit integration;
            vm = nixosVmTest;
          };
        }
      );

      legacyPackages = forAllSystems (
        pkgs:
        let
          system = pkgs.stdenv.hostPlatform.system;
          builtForLinux =
            build
              nixpkgs.legacyPackages.${builtins.replaceStrings [ "darwin" ] [ "linux" ] system};
          inherit (self.checks.${system}) integration;
        in
        pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isDarwin {
          vmChecks = {
            nixos = pkgs.linkFarm "nixos" {
              inherit integration;
              vm = vmTest pkgs builtForLinux;
            };
          };
        }
      );

      devShells = forAllSystems (
        pkgs:
        let
          tools = toolsOf pkgs;
        in
        {
          default = pkgs.mkShell {
            packages = [
              tools.cargo
              tools.cargo-about
              tools.cargo-deny
              tools.rustc
              tools.clippy
              tools.rustfmt
              tools.rust-analyzer
              tools.nodejs_26
              tools.pnpm
              tools.python3
              tools.sccache
            ];

            RUSTC_WRAPPER = "sccache";
          };
        }
      );
    };
}
