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

      toolsOf = pkgs: (import ./nix/toolchain.nix { inherit pkgs; }).tools;
      linuxPkgsOf =
        pkgs:
        nixpkgs.legacyPackages.${
          builtins.replaceStrings [ "darwin" ] [ "linux" ] pkgs.stdenv.hostPlatform.system
        };

      partsOf =
        pkgs:
        let
          inherit (pkgs.stdenv.hostPlatform) system;
          craneLib = crane.mkLib pkgs;
          toolchain = import ./nix/toolchain.nix { inherit pkgs; };
          inherit (toolchain) tools;
          client = import ./nix/client.nix { inherit pkgs tools version; };
          compliance = import ./nix/compliance.nix {
            inherit
              pkgs
              craneLib
              tools
              project
              ;
            inherit (client) client;
            linuxImagePackages = (partsOf (linuxPkgsOf pkgs)).compliance.imagePackages;
            nixpkgsRevision = nixpkgs.rev;
          };
          server = import ./nix/server.nix {
            inherit
              pkgs
              craneLib
              tools
              version
              ;
            inherit (compliance) clientWithNotices;
          };
          schemaCompatibility = import ./nix/schema-compatibility.nix {
            inherit pkgs tools version;
            inherit (server) serverTests integrationTestArgsWith;
            source = self;
          };
          release = import ./nix/release.nix {
            inherit pkgs tools compliance;
            inherit (server) server;
          };
          repository = import ./nix/repository.nix {
            inherit pkgs tools;
            source = self;
            targets = {
              packages = self.packages.${system};
              checks = self.checks.${system};
            };
          };
        in
        {
          inherit
            toolchain
            client
            compliance
            server
            schemaCompatibility
            release
            repository
            ;
        };

      group =
        pkgs: name: description: members:
        pkgs.lib.addMetaAttrs { inherit description; } (pkgs.linkFarm name members);
      nixosGroup = pkgs: group pkgs "nixos" "The checks of integration and the NixOS VM test";

      vmTest =
        pkgs: parts:
        pkgs.lib.addMetaAttrs { description = "Every supported installation in a virtual machine"; } (
          import ./nix/test.nix {
            inherit pkgs toolsOf;
            inherit (parts.release) release releaseArchive image;
            module = self.nixosModules.default;
          }
        );
    in
    {
      formatter = forAllSystems (pkgs: (toolsOf pkgs).nixfmt);

      packages = forAllSystems (
        pkgs:
        let
          parts = partsOf pkgs;
        in
        {
          default = parts.server.server;
        }
        // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
          inherit (parts.release) release releaseArchive image;
          inherit (parts.compliance) imageSbom;
        }
      );

      lib.testsOnSchema =
        { system, ... }@args:
        (partsOf nixpkgs.legacyPackages.${system}).schemaCompatibility.testsOnSchema (
          removeAttrs args [ "system" ]
        );

      nixosModules.default = import ./nix/module.nix (pkgs: (partsOf pkgs).server.server);

      checks = forAllSystems (
        pkgs:
        let
          inherit (partsOf pkgs)
            toolchain
            client
            compliance
            server
            schemaCompatibility
            release
            repository
            ;
          inherit (pkgs.stdenv.hostPlatform) isLinux;

          lintChecks = {
            inherit (toolchain)
              cargoAboutVersion
              cargoDenyVersion
              editorconfigCheckerVersion
              pnpmVersion
              rustStandardLibraryNoticesVersion
              rustToolchain
              ;
            inherit (client)
              clientLicenses
              clientLint
              clientPeers
              clientTypes
              ;
            inherit (compliance) crateNoticeLicenses toolLicenses;
            inherit (server)
              clippy
              projectVersion
              rustDependencies
              rustFormatting
              ;
            inherit (schemaCompatibility) waitingMigrations;
            inherit (repository)
              comments
              editorconfig
              markdownLinks
              nixFormatting
              scriptTests
              structure
              targetDescriptions
              workflows
              workflowScripts
              ;
          };
          buildChecks = {
            inherit (server) server;
          }
          // pkgs.lib.optionalAttrs isLinux {
            inherit (release) releaseLinkage imageClosure;
            inherit (compliance) sbom;
          };
          testChecks = {
            inherit (server) serverUnitTests;
            inherit (client) clientUnitTests;
          };
          serverIntegrationChecks = {
            inherit (server) serverIntegrationTests oldestPostgresqlTests;
            inherit (schemaCompatibility) nextReleaseSchema;
          }
          // pkgs.lib.optionalAttrs (schemaCompatibility ? previousReleaseTests) {
            inherit (schemaCompatibility) previousReleaseTests;
          };
          integrationChecks = serverIntegrationChecks // {
            inherit (client) clientIntegrationTests contract;
          };
          allChecks = lintChecks // buildChecks // testChecks // integrationChecks;
          serverTestChecks = serverIntegrationChecks // {
            inherit (testChecks) serverUnitTests;
          };

          quick = group pkgs "quick" "Checks of lint that read files without a build" {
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
          lint = group pkgs "lint" "Formatting, lints, licenses, versions and scripts" lintChecks;
          build =
            group pkgs "build"
              "The checks of lint, the server and, on Linux, the content of release archive and image"
              ({ inherit lint; } // buildChecks);
          test = group pkgs "test" "The checks of build and the unit tests" (
            { inherit build; } // testChecks
          );
          integration = group pkgs "integration" "The checks of test and the integration tests" (
            { inherit test; } // integrationChecks
          );
          serverTests =
            group pkgs "server-tests" "The checks of integration that run tests of the server"
              serverTestChecks;
          otherChecks = group pkgs "other-checks" "The checks of integration without those of serverTests" (
            removeAttrs allChecks (builtins.attrNames serverTestChecks)
          );
        in
        allChecks
        // {
          inherit (server) planning;
          inherit
            quick
            lint
            build
            test
            integration
            serverTests
            otherChecks
            ;
        }
        // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux rec {
          nixosVmTest = vmTest pkgs { inherit release; };
          nixos = nixosGroup pkgs {
            inherit integration;
            vm = nixosVmTest;
          };
        }
      );

      legacyPackages = forAllSystems (
        pkgs:
        let
          inherit (pkgs.stdenv.hostPlatform) system;
          inherit (self.checks.${system}) integration;
        in
        pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isDarwin {
          vmChecks = {
            nixos = nixosGroup pkgs {
              inherit integration;
              vm = vmTest pkgs (partsOf (linuxPkgsOf pkgs));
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
