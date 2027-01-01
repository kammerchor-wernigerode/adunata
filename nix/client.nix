{
  pkgs,
  tools,
  version,
}:
let
  inherit (pkgs) lib;

  clientSourceOf =
    files:
    lib.fileset.toSource {
      root = ../.;
      fileset = lib.fileset.intersection (lib.fileset.gitTracked ../.) files;
    };
  clientFiles = lib.fileset.union ../client ../server/locales;
  clientTestFiles = lib.fileset.unions [
    (lib.fileset.fileFilter (file: lib.hasInfix ".test." file.name) ../client)
    ../client/playwright
    ../client/playwright.config.ts
    ../client/src/api/generated/api.faker.ts
    ../client/src/api/generated/api.msw.ts
    ../client/src/l10n/testing.tsx
    ../client/src/testing
  ];
  clientSource = clientSourceOf clientFiles;

  pnpmFetcherVersion = 5;

  pnpmDepsInputsDigest = builtins.substring 0 8 (
    builtins.hashString "sha256" (
      builtins.readFile ../client/pnpm-lock.yaml
      + builtins.readFile ../client/pnpm-workspace.yaml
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
    hash = lib.trim (builtins.readFile ../client/pnpm-deps.hash);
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
    src = clientSourceOf (lib.fileset.difference clientFiles clientTestFiles);
    outputs = [
      "out"
      "bundledPackages"
    ];
    installPhase = ''
      cp -r dist $out
      cp node_modules/.bundled-packages.json $bundledPackages
    '';
  };
in
{
  inherit client;

  contract = clientPackage {
    pname = "adunata-contract";
    meta.description = "Whether the generated API code of the client matches client/openapi.json";
    buildPhase = "sh scripts/check-generated.sh";
    installPhase = "touch $out";
  };

  clientUnitTests = clientPackage {
    pname = "adunata-client-unit-tests";
    meta.description = "Unit tests of the client";
    buildPhase = "pnpm test";
    installPhase = "touch $out";
  };

  clientIntegrationTests = clientPackage {
    pname = "adunata-client-integration-tests";
    meta.description = "Integration tests of the client, including builds that have to fail on a warning";
    buildPhase = "pnpm run test:integration";
    installPhase = "touch $out";
  };

  clientLicenses = clientPackage {
    pname = "adunata-client-licenses";
    meta.description = "Whether server/deny.toml allows the license of every installed client package or, for a package that only build and test use, client/license-exceptions.json";
    src = clientSourceOf (lib.fileset.union clientFiles ../server/deny.toml);
    buildPhase = "pnpm run lint:licenses";
    installPhase = "touch $out";
  };

  clientPeers = clientPackage {
    pname = "adunata-client-peers";
    meta.description = "Whether every installed client package accepts the installed versions of its peer dependencies";
    buildPhase = "pnpm run lint:peers";
    installPhase = "touch $out";
  };

  clientTypes = clientPackage {
    pname = "adunata-client-types";
    meta.description = "Types of the client and of its tests";
    buildPhase = "pnpm exec tsc -b";
    installPhase = "touch $out";
  };

  clientLint = clientPackage {
    pname = "adunata-client-lint";
    meta.description = "Lints of the client with oxlint, including the structure of its folders";
    buildPhase = ''
      ${lib.optionalString pkgs.stdenv.hostPlatform.isLinux setTsgolintInterpreter}
      pnpm run lint
    '';
    installPhase = "touch $out";
  };
}
