{
  pkgs,
  tools,
  server,
  compliance,
}:
let
  inherit (pkgs) lib;

  inherit (compliance)
    archiveSbom
    clientWithNotices
    imageNotices
    imagePackages
    versionOf
    ;
  inherit (pkgs.stdenv.hostPlatform) system;

  release =
    pkgs.runCommand "adunata-release-${system}"
      {
        meta.description = "Files of the release archive, with a binary that runs on every supported distribution";
        nativeBuildInputs = [ tools.patchelf ];
      }
      ''
        mkdir $out
        cp ${server}/bin/adunata $out/adunata
        chmod u+w $out/adunata
        patchelf --set-interpreter /${pkgs.stdenv.hostPlatform.libDir}/${builtins.baseNameOf pkgs.stdenv.cc.bintools.dynamicLinker} --remove-rpath $out/adunata
        cp ${../deploy/systemd/adunata.service} $out/adunata.service
        cp ${../deploy/systemd/adunata.env.example} $out/adunata.env.example
        cp ${../LICENSE} $out/LICENSE
        cp ${clientWithNotices}/licenses.txt ${clientWithNotices}/licenses-rust.html $out/
        cp ${archiveSbom} $out/sbom.cdx.json
      '';

  imageRoots = [
    server
    pkgs.cacert
  ];
in
{
  inherit release;

  releaseArchive =
    pkgs.runCommand "adunata-release-archive-${system}"
      { meta.description = "Release archive with its SBOM and checksums"; }
      ''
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
    pkgs.runCommand "check-release-linkage"
      {
        meta.description = "Whether the release binary needs only glibc and libgcc_s in versions that every supported distribution ships";
        nativeBuildInputs = [ tools.binutils ];
      }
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

  imageClosure =
    pkgs.runCommand "check-image-closure"
      {
        meta.description = "Whether the image contains exactly the packages from nixpkgs whose notices it carries";
        closure = pkgs.closureInfo { rootPaths = imageRoots; };
        expected = lib.concatMapStrings (entry: "${entry.name}-${versionOf entry}\n") imagePackages;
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
    meta.description = "OCI image of the server with its license notices";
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
}
