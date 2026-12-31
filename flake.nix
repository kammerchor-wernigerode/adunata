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

      vmTest =
        pkgs: parts:
        import ./nix/test.nix {
          inherit pkgs toolsOf;
          inherit (parts.release) release releaseArchive image;
          module = self.nixosModules.default;
        };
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
          integrationChecks = {
            inherit (server) serverIntegrationTests oldestPostgresqlTests;
            inherit (client) clientIntegrationTests contract;
            inherit (schemaCompatibility) nextReleaseSchema;
          }
          // pkgs.lib.optionalAttrs (schemaCompatibility ? previousReleaseTests) {
            inherit (schemaCompatibility) previousReleaseTests;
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
          inherit (server) planning;
          inherit
            quick
            lint
            build
            test
            integration
            ;
        }
        // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux rec {
          nixosVmTest = vmTest pkgs { inherit release; };
          nixos = pkgs.linkFarm "nixos" {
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
            nixos = pkgs.linkFarm "nixos" {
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
