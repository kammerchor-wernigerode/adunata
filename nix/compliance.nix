{
  pkgs,
  craneLib,
  tools,
  project,
  client,
  linuxImagePackages,
  nixpkgsRevision,
}:
let
  inherit (pkgs) lib;

  nixpkgsOnlyLicenses = [
    "GPL-2.0-only"
    "GPL-2.0-or-later"
    "GPL-3.0-or-later"
    "LGPL-2.0-or-later"
    "LGPL-3.0-or-later"
    "PostgreSQL"
  ];

  cargoAbout =
    suffix: arguments: file:
    craneLib.mkCargoDerivation {
      src = lib.fileset.toSource {
        root = ../server;
        fileset = lib.fileset.unions [
          (lib.fileset.fileFilter (file: file.name == "Cargo.toml") ../server)
          ../server/Cargo.lock
          ../server/about.toml
          ../server/about.hbs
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
        cp ${../client/package.json} package.json
        cp ${../client/pnpm-lock.yaml} pnpm-lock.yaml
        cp ${../client/pnpm-workspace.yaml} pnpm-workspace.yaml
        export HOME=$TMPDIR
        pnpm sbom --lockfile-only --sbom-format cyclonedx --sbom-spec-version 1.6 > $out
      '';

  sbomWith =
    arguments:
    pkgs.runCommand "adunata-sbom"
      {
        meta.description = "SBOM in CycloneDX of the crates, the client packages and, for the image, its packages from nixpkgs";
        nativeBuildInputs = [ tools.python3 ];
      }
      ''
        python3 ${../dev/sbom.py} --version ${project.version} --license ${project.license} --crates ${crateList}/crates.json --client ${clientPackageList} --bundled ${client.bundledPackages} ${arguments} > $out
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

  clientWithNotices = pkgs.runCommand "adunata-client-with-notices" { } ''
    cp -r ${client} $out
    chmod -R u+w $out
    cat ${crateNotices}/licenses.txt >> $out/licenses.txt
    printf '\nThe binary was built with Rust %s. licenses-rust.html next to this file holds the copyright notices of its standard library.\n' ${tools.rustc.version} >> $out/licenses.txt
    cp ${rustStandardLibraryNotices} $out/licenses-rust.html
  '';

  rustStandardLibraryNotices = "${tools.rustc-prebuilt.unwrapped}/share/doc/rust/COPYRIGHT-library.html";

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
      map lib.licenses.toSPDX (lib.toList entry.package.meta.license);

  imagePackageNotice =
    entry:
    let
      source = entry.source or entry.package.src;
      url = source.url or (builtins.head source.urls);
    in
    assert lib.assertMsg ((source.version or (versionOf entry)) == versionOf entry)
      "The source of ${entry.name} in imagePackages names version ${source.version or ""}, but the image contains ${versionOf entry}. Update url, outputHash and version of the source.";
    ''
      mkdir -p "$dir/${entry.name}"
      ${lib.concatMapStrings (file: ''
        cp ${./licenses}/${file} "$dir/${entry.name}/"
      '') entry.licenseFiles}
      cat > "$dir/${entry.name}/SOURCE" <<'EOF'
      Package: ${entry.name} ${versionOf entry}
      Licenses: ${lib.concatStringsSep ", " (licenseIdsOf entry)}
      Built by nixpkgs revision ${nixpkgsRevision} from the source
      ${url}
      with the hash ${source.outputHash}.
      The revision of nixpkgs names every patch applied to that source.
      EOF
    '';

  imageNotices = pkgs.runCommand "adunata-image-notices" { } ''
    dir=$out/share/licenses
    mkdir -p "$dir"
    cp ${clientWithNotices}/licenses.txt ${clientWithNotices}/licenses-rust.html "$dir/"
    cp ${../LICENSE} "$dir/LICENSE"
    cp ${imageSbom} "$dir/sbom.cdx.json"
    ${lib.concatMapStrings imagePackageNotice imagePackages}
  '';
in
{
  inherit
    archiveSbom
    clientWithNotices
    imageNotices
    imagePackages
    imageSbom
    versionOf
    ;

  sbom =
    pkgs.runCommand "check-sbom"
      {
        meta.description = "Whether the SBOMs of the archive and of the image match the CycloneDX schema";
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
        python3 ${../dev/validate_sbom.py} ${archiveSbom} ${imageSbom}
        touch $out
      '';

  crateNoticeLicenses =
    let
      allowed =
        file: key: lib.sort lib.lessThan (lib.attrByPath key [ ] (fromTOML (builtins.readFile file)));
    in
    pkgs.runCommand "check-crate-notice-licenses"
      {
        meta.description = "Whether server/about.toml accepts the same licenses for the notices as server/deny.toml allows";
      }
      (
        if
          allowed ../server/about.toml [ "accepted" ] == allowed ../server/deny.toml [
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
      allowed = (fromTOML (builtins.readFile ../server/deny.toml)).licenses.allow ++ nixpkgsOnlyLicenses;
      packages = builtins.attrValues tools ++ map (entry: entry.package) linuxImagePackages;
      isAllowed = license: builtins.elem (license.spdxId or null) allowed;
      problemsOf =
        package:
        let
          licenses = lib.toList (package.meta.license or [ ]);
        in
        if licenses == [ ] then
          [ "${package.name} declares no license" ]
        else
          lib.concatMap (
            license:
            if lib.licenses.evaluateProperty isAllowed true license then
              [ ]
            else
              [ "${package.name} is under ${lib.licenses.toSPDX license}, which no allowed list names" ]
          ) licenses;
      problems = lib.concatMap problemsOf packages;
    in
    pkgs.runCommand "check-tool-licenses"
      {
        meta.description = "Whether an allowed license covers every tool from nixpkgs and every package in the image";
      }
      (
        if problems == [ ] then
          "touch $out"
        else
          ''
            printf '%s\n' ${lib.escapeShellArgs problems}
            echo "Every tool from nixpkgs needs a license from server/deny.toml or from nixpkgsOnlyLicenses in nix/compliance.nix."
            exit 1
          ''
      );
}
