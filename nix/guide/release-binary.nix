{
  stdenv,
  fetchurl,
  autoPatchelfHook,
}:
let
  inherit (stdenv.hostPlatform) system;
  hashes = {
    x86_64-linux = "<hash of adunata-x86_64-linux.tar.gz>";
    aarch64-linux = "<hash of adunata-aarch64-linux.tar.gz>";
  };
in
stdenv.mkDerivation (finalAttrs: {
  pname = "adunata";
  version = "<version>";
  src = fetchurl {
    url = "https://github.com/kammerchor-wernigerode/adunata/releases/download/v${finalAttrs.version}/adunata-${system}.tar.gz";
    sha256 = hashes.${system};
  };
  sourceRoot = ".";
  nativeBuildInputs = [ autoPatchelfHook ];
  buildInputs = [ stdenv.cc.cc.lib ];
  installPhase = "install -D adunata $out/bin/adunata";
  meta.mainProgram = "adunata";
})
