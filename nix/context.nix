{
  lib,
  craneLib,
  server,
  serverSource,
  withServices,
}:
folder:
let
  context = import folder;
  name = baseNameOf folder;
  manifestOf = path: fromTOML (builtins.readFile (server + "/${path}/Cargo.toml"));
  workspace = (manifestOf ".").workspace;

  pathOfCrate = lib.mapAttrs (_: crate: crate.path) (
    lib.filterAttrs (_: crate: crate ? path) workspace.dependencies
  );
  usedBy =
    path:
    let
      manifest = manifestOf path;
      tables = [ manifest ] ++ lib.attrValues (manifest.target or { });
      dependencies = lib.mergeAttrsList (
        lib.concatMap (table: [
          (table.dependencies or { })
          (table.dev-dependencies or { })
          (table.build-dependencies or { })
        ]) tables
      );
    in
    lib.attrValues (lib.intersectAttrs dependencies pathOfCrate);
  entriesOf = map (key: {
    inherit key;
  });

  rings = map (ring: "${name}/${ring}") [
    "domain"
    "application"
    "adapters"
  ];
  crates = map (crate: crate.key) (
    builtins.genericClosure {
      startSet = entriesOf rings;
      operator = crate: entriesOf (usedBy crate.key);
    }
  );
  crateSources = lib.fileset.toSource {
    root = server;
    fileset = lib.fileset.intersection (lib.fileset.fromSource serverSource) (
      lib.fileset.unions (map (path: server + "/${path}") crates ++ [ (server + "/migrations") ])
    );
  };
  sourceWithPlaceholders = craneLib.mkDummySrc {
    src = serverSource;
    cleanCargoTomlFilter = _: true;
    extraDummyScript = ''
      rm --recursive ${lib.concatMapStringsSep " " (path: "$out/${path}") crates}
      cp --recursive --no-preserve=mode ${crateSources}/. $out/
    '';
  };

  packages = lib.concatMapStringsSep " " (path: "--package ${(manifestOf path).package.name}") rings;
  common = {
    pname = "adunata-${name}";
    inherit (workspace.package) version;
    strictDeps = true;
    cargoVendorDir = craneLib.vendorCargoDeps { src = serverSource; };
  };
in
craneLib.mkCargoDerivation (
  common
  // withServices context.services
  // {
    src = sourceWithPlaceholders;
    pnameSuffix = "-tests";
    cargoArtifacts = craneLib.buildDepsOnly (
      common
      // {
        dummySrc = craneLib.mkDummySrc { src = serverSource; };
        buildPhaseCargoCommand = "cargoWithProfile test --locked ${packages} --no-run";
        doCheck = false;
      }
    );
    buildPhaseCargoCommand = "";
    doCheck = true;
    checkPhaseCargoCommand = "cargoWithProfile test --locked ${packages}";
    doInstallCargoArtifacts = false;
    meta = { inherit (context) description; };
  }
)
