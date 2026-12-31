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
    ../client/e2e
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
    src = clientSourceOf (lib.fileset.union clientFiles ../server/deny.toml);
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
      ${lib.optionalString pkgs.stdenv.hostPlatform.isLinux setTsgolintInterpreter}
      pnpm run lint
    '';
    installPhase = "touch $out";
  };
}
