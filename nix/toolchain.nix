{
  pkgs,
}:
let
  inherit (pkgs) lib;

  nixpkgsShipsFixedPnpm = lib.versionAtLeast pkgs.pnpm.version "12.10.0";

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
          lib.licenses.mit
          lib.licenses.bsd2
        ];
        mainProgram = "pnpm";
      };
    });

  pnpm =
    if nixpkgsShipsFixedPnpm || !fixedPnpmBinaries ? ${pkgs.stdenv.hostPlatform.system} then
      pkgs.pnpm
    else
      fixedPnpm;

  tools = {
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
    inherit pnpm;
    rustc-prebuilt = pkgs.rust.packages.prebuilt.rustc;
  };
in
{
  inherit tools;

  rustToolchain =
    pkgs.runCommand "check-rust-toolchain"
      {
        meta.description = "Whether server/rust-toolchain.toml pins the Rust that builds the server";
        nativeBuildInputs = [ tools.rustc ];
      }
      ''
        pinned=$(sed --quiet 's/^channel = "\(.*\)"$/\1/p' ${../server/rust-toolchain.toml})
        if [ "$(rustc --version | cut --delimiter=' ' --fields=2)" != "$pinned" ]; then
          echo "server/rust-toolchain.toml pins Rust $pinned, but nixpkgs ships $(rustc --version). Set the channel to the version of nixpkgs."
          exit 1
        fi
        touch $out
      '';

  editorconfigCheckerVersion =
    pkgs.runCommand "check-editorconfig-checker-version"
      { meta.description = "Whether client/package.json pins the editorconfig-checker of the flake"; }
      ''
        pinned=$(sed --quiet 's/.*EC_VERSION=v\([0-9.]*\) .*/\1/p' ${../client/package.json})
        if [ "$pinned" != "${tools.editorconfig-checker.version}" ]; then
          echo "pnpm run lint:editorconfig pins editorconfig-checker $pinned, but nixpkgs ships ${tools.editorconfig-checker.version}. Set EC_VERSION in client/package.json to the version of nixpkgs."
          exit 1
        fi
        touch $out
      '';

  pnpmVersion =
    let
      pinned =
        (builtins.fromJSON (builtins.readFile ../client/package.json)).packageManager or "no version";
    in
    pkgs.runCommand "check-pnpm-version"
      {
        meta.description = "Whether client/package.json pins the pnpm of the flake and whether the flake still needs its own pnpm";
      }
      (
        if nixpkgsShipsFixedPnpm then
          ''
            echo "nixpkgs ships the fixed pnpm ${pkgs.pnpm.version}. Remove nixpkgsShipsFixedPnpm with its branch in this check, fixedPnpmBinaries, fixedPnpm, the binding pnpm and the second half of the description of this check from nix/toolchain.nix and use the pnpm of nixpkgs. Set packageManager in client/package.json to pnpm@${pkgs.pnpm.version}, run pnpm install --lockfile-only in client/ and write the hash that the build names to client/pnpm-deps.hash."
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

  cargoDenyVersion =
    pkgs.runCommand "check-cargo-deny-version"
      { meta.description = "Whether CONTRIBUTING.md names the cargo-deny of the flake"; }
      ''
        pinned=$(sed --quiet 's/.*cargo-deny@\([0-9.]*\).*/\1/p' ${../CONTRIBUTING.md})
        if [ "$pinned" != "${tools.cargo-deny.version}" ]; then
          echo "CONTRIBUTING.md pins cargo-deny $pinned, but nixpkgs ships ${tools.cargo-deny.version}. Set the version in CONTRIBUTING.md to the version of nixpkgs."
          exit 1
        fi
        touch $out
      '';

  cargoAboutVersion =
    pkgs.runCommand "check-cargo-about-version"
      { meta.description = "Whether CONTRIBUTING.md names the cargo-about of the flake"; }
      ''
        pinned=$(sed --quiet 's/.*cargo-about@\([0-9.]*\).*/\1/p' ${../CONTRIBUTING.md})
        if [ "$pinned" != "${tools.cargo-about.version}" ]; then
          echo "CONTRIBUTING.md pins cargo-about $pinned, but nixpkgs ships ${tools.cargo-about.version}. Set the version in CONTRIBUTING.md to the version of nixpkgs."
          exit 1
        fi
        touch $out
      '';

  rustStandardLibraryNoticesVersion =
    pkgs.runCommand "check-rust-standard-library-notices-version"
      {
        meta.description = "Whether the notices of the Rust standard library belong to the Rust that builds the server";
      }
      (
        if tools.rustc-prebuilt.version == tools.rustc.version then
          "touch $out"
        else
          ''
            echo "The notices of the Rust standard library come from the prebuilt rustc ${tools.rustc-prebuilt.version}, but the server is built with Rust ${tools.rustc.version}. Take COPYRIGHT-library.html of the release of Rust ${tools.rustc.version} instead."
            exit 1
          ''
      );
}
