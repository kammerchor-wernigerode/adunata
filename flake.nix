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

      project = (fromTOML (builtins.readFile ./server/Cargo.toml)).workspace.package;
      inherit (project) version;

      linuxPkgsOf =
        pkgs:
        nixpkgs.legacyPackages.${
          builtins.replaceStrings [ "darwin" ] [ "linux" ] pkgs.stdenv.hostPlatform.system
        };

      toolchainOf = pkgs: import ./nix/toolchain.nix { inherit pkgs; };
      toolsOf = pkgs: (toolchainOf pkgs).tools;

      build =
        pkgs:
        let
          craneLib = crane.mkLib pkgs;
          tools = toolsOf pkgs;
          clientParts = import ./nix/client.nix { inherit pkgs tools version; };
          inherit (clientParts) client;

          compliance = import ./nix/compliance.nix {
            inherit
              pkgs
              craneLib
              tools
              project
              client
              ;
            linuxImagePackages = (build (linuxPkgsOf pkgs)).imagePackages;
            nixpkgsRevision = nixpkgs.rev;
          };
          inherit (compliance)
            archiveSbom
            clientWithNotices
            imageNotices
            imagePackages
            versionOf
            ;

          serverParts = import ./nix/server.nix {
            inherit
              pkgs
              craneLib
              tools
              version
              clientWithNotices
              ;
          };
          inherit (serverParts) server serverTests integrationTestArgsWith;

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
                  echo "The packages from nixpkgs in the image differ from imagePackages in nix/compliance.nix. Lines with > are in the image without an entry, lines with < are entries that the image no longer contains."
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
            testsOnSchema
            nextSchema
            ;
          inherit (compliance)
            crateNoticeLicenses
            imageSbom
            sbom
            toolLicenses
            ;

          inherit (serverParts)
            clippy
            oldestPostgresqlTests
            planning
            projectVersion
            rustDependencies
            rustFormatting
            serverIntegrationTests
            serverUnitTests
            ;
          nextReleaseSchema = testsOnSchema { schema = nextSchema "--end-support"; };

          inherit (clientParts)
            contract
            clientUnitTests
            clientIntegrationTests
            clientLicenses
            clientPeers
            clientTypes
            clientLint
            ;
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

            inherit (toolchainOf pkgs)
              cargoAboutVersion
              cargoDenyVersion
              editorconfigCheckerVersion
              pnpmVersion
              rustStandardLibraryNoticesVersion
              rustToolchain
              ;

            inherit (built) crateNoticeLicenses toolLicenses;
            inherit (built) clientLicenses clientPeers;

            inherit (built) projectVersion;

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
          builtForLinux = build (linuxPkgsOf pkgs);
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
