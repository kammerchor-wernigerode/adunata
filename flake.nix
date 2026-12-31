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

          schemaCompatibility = import ./nix/schema-compatibility.nix {
            inherit
              pkgs
              tools
              version
              serverTests
              integrationTestArgsWith
              ;
            source = self;
          };

          releaseParts = import ./nix/release.nix {
            inherit
              pkgs
              tools
              server
              compliance
              ;
          };
        in
        {
          inherit
            client
            server
            imagePackages
            ;
          inherit (compliance)
            crateNoticeLicenses
            imageSbom
            sbom
            toolLicenses
            ;
          inherit schemaCompatibility;
          inherit (releaseParts)
            image
            imageClosure
            release
            releaseArchive
            releaseLinkage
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
        (build nixpkgs.legacyPackages.${system}).schemaCompatibility.testsOnSchema (
          removeAttrs args [ "system" ]
        );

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

            inherit (built.schemaCompatibility) waitingMigrations;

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
              clientIntegrationTests
              contract
              ;
            inherit (built.schemaCompatibility) nextReleaseSchema;
          }
          // pkgs.lib.optionalAttrs (built.schemaCompatibility ? previousReleaseTests) {
            inherit (built.schemaCompatibility) previousReleaseTests;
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
