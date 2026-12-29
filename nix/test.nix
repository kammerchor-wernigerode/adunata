{
  pkgs,
  toolsOf,
  module,
  release,
  releaseArchive,
  image,
}:
let
  inherit (pkgs) lib;

  testCertificates =
    pkgs.runCommand "adunata-test-certificates" { nativeBuildInputs = [ (toolsOf pkgs).openssl ]; }
      ''
        mkdir $out
        openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 \
          -subj "/CN=Adunata test authority" -keyout authority.key -out $out/authority.crt
        printf 'subjectAltName=IP:127.0.0.1,DNS:adunata.example.org\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n' > server.ext
        for server in mailpit postgresql nginx; do
          openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
            -subj "/CN=127.0.0.1" -keyout $out/$server.key -out $server.csr
          openssl x509 -req -in $server.csr -CA $out/authority.crt -CAkey authority.key -CAcreateserial -days 3650 \
            -extfile server.ext -out $out/$server.crt
        done
      '';

  mailpitWithImplicitTls =
    { pkgs, ... }:
    {
      systemd.services.mailpit = {
        wantedBy = [ "multi-user.target" ];
        serviceConfig.ExecStart = "${(toolsOf pkgs).mailpit}/bin/mailpit --smtp 127.0.0.1:1465 --listen 127.0.0.1:8025 --smtp-tls-cert ${testCertificates}/mailpit.crt --smtp-tls-key ${testCertificates}/mailpit.key --smtp-require-tls";
      };
    };

  postgresqlWithTls = {
    services.postgresql = {
      enableTCPIP = true;
      authentication = "host adunata adunata 127.0.0.0/8 trust";
      settings = {
        ssl = true;
        ssl_cert_file = "${testCertificates}/postgresql.crt";
        ssl_key_file = "/run/postgresql-tls/postgresql.key";
      };
    };
    systemd.tmpfiles.rules = [
      "d /run/postgresql-tls 0755 root root -"
      "C /run/postgresql-tls/postgresql.key - - - - ${testCertificates}/postgresql.key"
      "z /run/postgresql-tls/postgresql.key 0640 root postgres -"
    ];
  };

  trustsTestAuthority = {
    security.pki.certificateFiles = [ "${testCertificates}/authority.crt" ];
  };

  evaluated =
    settings:
    (import (pkgs.path + "/nixos/lib/eval-config.nix") {
      system = "${pkgs.stdenv.hostPlatform.parsed.cpu.name}-linux";
      modules = [
        module
        {
          system.stateVersion = lib.trivial.release;
          services.adunata = {
            enable = true;
            http.publicUrl = "http://localhost:8080";
            localization.timeZone = "Europe/Berlin";
            mail.sender = "Adunata <adunata@example.org>";
            smtp.host = "127.0.0.1";
          }
          // settings;
        }
      ];
    }).config;

  unitWithoutOptionalSettings =
    let
      unit = (evaluated { }).systemd.services.adunata;
    in
    {
      variables = lib.filter (lib.hasPrefix "ADNT_") (lib.attrNames unit.environment);
      credentials = unit.serviceConfig.LoadCredential;
    };

  refusalsOfEmptyOption =
    settings:
    map (refusal: refusal.message) (
      lib.filter (entry: !entry.assertion && lib.hasPrefix "services.adunata" entry.message)
        (evaluated (
          {
            smtp.host = "";
          }
          // settings
        )).assertions
    );
in
pkgs.testers.runNixOSTest {
  name = "adunata";

  nodes = {
    nixos =
      { pkgs, ... }:
      {
        imports = [
          module
          mailpitWithImplicitTls
          postgresqlWithTls
          trustsTestAuthority
        ];
        environment.systemPackages = [
          pkgs.caddy
          pkgs.nginx
        ];
        environment.etc."adunata/adunata.toml" = {
          mode = "0600";
          text = ''
            [http]
            listen-address = "127.0.0.1:9000"

            [legal]
            imprint-url = "https://choir.example.org/imprint"

            [ensemble]
            name = "Name from the file"
          '';
        };
        services.adunata = {
          enable = true;
          configFile = "/etc/adunata/adunata.toml";
          ensemble.name = "100 %Lindenhall";
          http.publicUrl = "http://localhost:8080";
          localization.timeZone = "Europe/Berlin";
          mail.sender = "Adunata <adunata@example.org>";
          smtp = {
            host = "127.0.0.1";
            port = 1465;
            encryption = "tls";
          };
          bootstrap = {
            organizerMail = "organizer@example.org";
            organizerFirstName = "Ada";
            organizerLastName = "Lovelace";
          };
        };
      };

    prebuilt =
      { pkgs, ... }:
      {
        imports = [
          module
          ./guide/nginx.nix
        ];
        services.adunata = {
          enable = true;
          package =
            (pkgs.callPackage ./guide/release-binary.nix {
              fetchurl = { url, ... }: "${releaseArchive}/${baseNameOf url}";
            }).overrideAttrs
              {
                version = "of-this-commit";
                __intentionallyOverridingVersion = true;
              };
          http.publicUrl = "http://localhost:8080";
          localization.timeZone = "Europe/Berlin";
          mail.sender = "Adunata <adunata@example.org>";
          smtp.host = "127.0.0.1";
          bootstrap = {
            organizerMail = "organizer@example.org";
            organizerFirstName = "Ada";
            organizerLastName = "Lovelace";
          };
        };
      };

    binary =
      { pkgs, ... }:
      {
        imports = [
          mailpitWithImplicitTls
          trustsTestAuthority
        ];
        environment.ldso = pkgs.stdenv.cc.bintools.dynamicLinker;
        systemd.settings.Manager.DefaultEnvironment = "LD_LIBRARY_PATH=${pkgs.stdenv.cc.cc.lib}/lib";
        services.postgresql = {
          enable = true;
          authentication = lib.mkForce ''
            local all postgres peer
            host all all 127.0.0.1/32 scram-sha-256
          '';
        };
      };

    container =
      { pkgs, ... }:
      {
        imports = [
          mailpitWithImplicitTls
          postgresqlWithTls
        ];
        virtualisation.podman.enable = true;
        virtualisation.docker.enable = true;
        environment.systemPackages = [ (toolsOf pkgs).openssl ];
        networking.hosts."172.30.0.1" = [ "adunata-postgres" ];
        networking.firewall.extraCommands = "iptables -A nixos-fw -s 172.30.0.0/24 -p tcp --dport 5432 -j nixos-fw-accept";
        virtualisation.memorySize = 2048;
        virtualisation.diskSize = 4096;
        environment.etc."adunata/compose.yaml".text = builtins.toJSON {
          services.adunata = {
            image = "adunata:latest";
            restart = "on-failure";
            network_mode = "host";
            environment = {
              ADNT_HTTP_LISTEN_ADDRESS = "127.0.0.1:8080";
              ADNT_HTTP_PUBLIC_URL = "http://localhost:8080";
              ADNT_DATABASE_URL = "postgres://adunata@127.0.0.1/adunata";
              ADNT_SMTP_HOST = "127.0.0.1";
              ADNT_SMTP_PORT = "1465";
              ADNT_SMTP_ENCRYPTION = "tls";
              ADNT_MAIL_SENDER = "Adunata <adunata@example.org>";
              ADNT_LOCALIZATION_TIME_ZONE = "Europe/Berlin";
            };
          };
        };
        services.postgresql = {
          enable = true;
          authentication = "host adunata adunata 172.30.0.0/24 trust";
          ensureDatabases = [ "adunata" ];
          ensureUsers = [
            {
              name = "adunata";
              ensureDBOwnership = true;
            }
          ];
        };
      };
  };

  testScript = ''
    import json
    import re
    import shlex
    from pathlib import Path

    guide = Path("${../docs/operating/installation.md}").read_text()

    def guide_block(heading, text):
        current, found = "", []
        for part in re.finditer(r"^#+ (?P<heading>[^\n]+)$|^```\w*\n(?P<block>.*?)^```$", guide, re.MULTILINE | re.DOTALL):
            if part["heading"]:
                current = part["heading"]
            elif current == heading and text in part["block"]:
                found.append(part["block"])
        assert len(found) == 1, f"the installation guide has {len(found)} blocks with {text!r} under {heading!r} instead of one"
        return found[0]

    def run_block(machine, block):
        return machine.succeed(f"cd /etc/adunata && bash -e -c {shlex.quote(block)} < /dev/null")

    def query(machine, sql):
        return machine.succeed(f'sudo -u postgres psql -d adunata -tAc "{sql}"').strip()

    organizer = "organizer@example.org Ada Lovelace"
    unset_comment_days = "config --unset retention.comment-days"

    def add_second_organizer(machine, grant):
        run_block(machine, grant.replace(organizer, "second@example.org Grace Hopper"))

    def assert_grants_role(machine, grant):
        query(machine, "DELETE FROM access.organizers WHERE member_id = (SELECT id FROM roster.members WHERE mail = 'organizer@example.org')")
        run_block(machine, grant)
        active = query(
            machine,
            "SELECT count(*) FROM access.organizers JOIN roster.members ON id = member_id WHERE active AND mail = 'organizer@example.org'",
        )
        assert active == "1", f"{active} active organizers after {grant}"

    def assert_commands_reach_running_service(machine, instance, grant, list_settings, expected):
        before = machine.succeed(instance)
        assert_grants_role(machine, grant)
        listed = run_block(machine, list_settings).splitlines()
        for setting in expected:
            assert "\t".join(setting) in listed, f"{setting} is missing in {listed}"
        assert machine.succeed(instance) == before, "the command restarted the service"

    def store_invalid_comment_days(machine):
        query(machine, "INSERT INTO configuration.settings (name, value) VALUES ('retention.comment-days', 'soon')")

    def assert_start_stops_with_65(machine):
        machine.execute("systemctl restart adunata.service")
        machine.wait_until_succeeds("systemctl is-failed adunata.service || nc -z 127.0.0.1 8080", timeout=60)
        machine.succeed("systemctl show adunata.service --property=ExecMainStatus | grep -x ExecMainStatus=65")

    def assert_serves_adunata(machine):
        health = json.loads(machine.succeed("curl --fail --silent http://127.0.0.1:8080/api/health"))
        assert health == {"status": "ready"}, health
        page = machine.succeed("curl --fail --silent http://127.0.0.1:8080/")
        assert "<title>Adunata</title>" in page, page

    def assert_serves_notices(machine):
        machine.succeed(
            "curl --fail --silent --output /tmp/licenses.txt http://127.0.0.1:8080/licenses.txt",
            "curl --fail --silent --output /tmp/licenses-rust.html http://127.0.0.1:8080/licenses-rust.html",
        )
        for pattern, file, gap in [
            ("^- axum ", "/tmp/licenses.txt", "the crates"),
            ("^react ", "/tmp/licenses.txt", "the client"),
            ("hashbrown", "/tmp/licenses-rust.html", "the standard library"),
        ]:
            status, _ = machine.execute(f"grep --quiet '{pattern}' {file}")
            assert status == 0, f"the notices lack {gap}, the VM received {machine.succeed('wc --bytes ' + file)}"

    def request_sign_in(machine):
        machine.wait_for_open_port(1465)
        request_sign_in_without_mail_server(machine)

    def request_sign_in_without_mail_server(machine):
        machine.succeed(
            "curl --fail --silent -H 'content-type: application/json'"
            " -d '{\"mail\":\"organizer@example.org\"}' http://127.0.0.1:8080/api/sign-in-requests"
        )

    def database_connection_encrypted(machine):
        encrypted = machine.succeed(
            "sudo -u postgres psql -d adunata -tAc"
            " \"SELECT ssl FROM pg_stat_ssl JOIN pg_stat_activity USING (pid) WHERE usename = 'adunata' ORDER BY backend_start DESC LIMIT 1\""
        ).strip()
        assert encrypted in ("t", "f"), encrypted
        return encrypted == "t"

    def connect_nixos_through(url):
        nixos.succeed(
            "mkdir -p /run/systemd/system/adunata.service.d",
            f"printf '[Service]\\nEnvironment=ADNT_DATABASE_URL={url}\\n' > /run/systemd/system/adunata.service.d/database.conf",
            "systemctl daemon-reload",
            "systemctl restart adunata.service",
        )
        nixos.wait_for_open_port(8080)
        assert_serves_adunata(nixos)
        assert database_connection_encrypted(nixos), url

    def assert_mail_arrives(machine, total=1):
        machine.wait_until_succeeds(
            f"curl --fail --silent http://127.0.0.1:8025/api/v1/messages | grep --quiet '\"total\":{total},'", timeout=90
        )

    with subtest("Module without configuration file and ensemble name"):
        unit = json.loads(${builtins.toJSON (builtins.toJSON unitWithoutOptionalSettings)})
        assert "ADNT_HTTP_PUBLIC_URL" in unit["variables"], unit
        assert "ADNT_CONFIG_FILE" not in unit["variables"], unit
        locked = {
            "ADNT_CONTACT_MAIL",
            "ADNT_ENSEMBLE_NAME",
            "ADNT_LEGAL_IMPRINT_URL",
            "ADNT_LEGAL_PRIVACY_URL",
            "ADNT_LOCALIZATION_DEFAULT_LANGUAGE",
            "ADNT_RETENTION_COMMENT_DAYS",
            "ADNT_RETENTION_RESPONSE_DAYS",
            "ADNT_SMTP_HELLO_NAME",
        } & set(unit["variables"])
        assert not locked, f"the module locks settings that nobody set: {locked}"
        assert unit["credentials"] == [], unit

    with subtest("Module refuses an empty option next to a configuration file"):
        refusals = json.loads(${
          builtins.toJSON (
            builtins.toJSON (refusalsOfEmptyOption {
              configFile = "/etc/adunata/adunata.toml";
            })
          )
        })
        assert len(refusals) == 1 and "ADNT_SMTP_HOST" in refusals[0], refusals
        assert json.loads(${builtins.toJSON (builtins.toJSON (refusalsOfEmptyOption { }))}) == []

    start_all()

    with subtest("Install on NixOS"):
        nixos.wait_for_unit("adunata.service")
        nixos.wait_until_succeeds("nc -z 127.0.0.1 8080 || nc -z 127.0.0.1 9000")
        status, _ = nixos.execute("nc -z 127.0.0.1 8080")
        assert status == 0, "listen-address in the configuration file wins over the default of the module"
        assert_serves_adunata(nixos)
        assert_serves_notices(nixos)
        applied = nixos.succeed("sudo -u postgres psql -d adunata -tAc 'SELECT count(*) FROM _sqlx_migrations WHERE success'")
        assert int(applied) >= 2, applied
        exposure = nixos.succeed("systemd-analyze security adunata.service | tail -1")
        print(exposure)
        assert not database_connection_encrypted(nixos), "the Unix socket must stay plain"

    with subtest("Configuration file and ensemble name on NixOS"):
        nixos.succeed("stat --format '%U %a' --dereference /etc/adunata/adunata.toml | grep -x 'root 600'")
        links = json.loads(nixos.succeed("curl --fail --silent http://127.0.0.1:8080/api/legal-links"))
        assert links["imprintUrl"] == "https://choir.example.org/imprint", links
        assert links["ensembleName"] == "100 %Lindenhall", links

    with subtest("Mail over TLS on NixOS, trusted through the host's store"):
        request_sign_in(nixos)
        assert_mail_arrives(nixos)

    with subtest("Database over TLS on NixOS, verified with the authority in sslrootcert"):
        connect_nixos_through("postgres://adunata@127.0.0.1/adunata?sslmode=verify-full&sslrootcert=${testCertificates}/authority.crt")

    with subtest("Database over TLS on NixOS, verified through the host's store"):
        connect_nixos_through("postgres://adunata@127.0.0.1/adunata?sslmode=verify-full")

    with subtest("Database over TLS on NixOS without TLS parameters"):
        connect_nixos_through("postgres://adunata@127.0.0.1/adunata")

    with subtest("Release binary in the package of the guide on NixOS"):
        assert guide_block("Release binary on NixOS", "autoPatchelfHook") == Path("${./guide/release-binary.nix}").read_text()
        prebuilt.wait_for_unit("adunata.service")
        prebuilt.wait_for_open_port(8080)
        assert_serves_adunata(prebuilt)

    with subtest("Install from release binary"):
        binary.wait_for_unit("postgresql.target")
        binary.succeed(
            "install -D -m 0755 ${release}/adunata /usr/local/bin/adunata",
            "mkdir -p /etc/adunata /run/systemd/system",
            "cp ${release}/adunata.service /run/systemd/system/adunata.service",
            "sed -e 's#adunata@localhost#adunata@127.0.0.1#' -e 's#mail.example.org#127.0.0.1#' -e 's#https://adunata.example.org#http://localhost:8080#' -e '/ADNT_SMTP_USERNAME/d' ${release}/adunata.env.example > /etc/adunata/adunata.env",
            "printf '%s\\n' ADNT_SMTP_PORT=1465 ADNT_SMTP_ENCRYPTION=tls ADNT_BOOTSTRAP_ORGANIZER_MAIL=organizer@example.org ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME=Ada ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME=Lovelace >> /etc/adunata/adunata.env",
            "install -m 0600 /dev/null /etc/adunata/database-password",
            "install -m 0600 /dev/null /etc/adunata/smtp-password",
            "echo 'correct horse' > /etc/adunata/database-password",
        )
        create_database = guide_block("Release binary", "createuser")
        binary.succeed(
            f"cat /etc/adunata/database-password /etc/adunata/database-password | setsid --wait bash -e -c {shlex.quote(create_database)}",
            "systemctl daemon-reload",
            "systemctl start adunata.service",
        )
        binary.wait_for_open_port(8080)
        assert_serves_adunata(binary)
        assert_serves_notices(binary)
        binary.succeed(
            "curl --fail --silent http://127.0.0.1:8080/licenses.txt | cmp - ${release}/licenses.txt",
            "curl --fail --silent http://127.0.0.1:8080/licenses-rust.html | cmp - ${release}/licenses-rust.html",
        )

    with subtest("Mail over TLS from the release binary, trusted through the host's store"):
        request_sign_in(binary)
        assert_mail_arrives(binary)

    with subtest("Commands of the guide for the release binary"):
        grant = guide_block("Recover organizer access", "systemd-run")
        add_second_organizer(binary, grant)
        assert_commands_reach_running_service(
            binary,
            "systemctl show --property=MainPID adunata",
            grant,
            guide_block("Read and change settings", "systemd-run"),
            [
                ("http.public-url", "http://localhost:8080", "environment"),
                ("database.password", "set", "environment"),
            ],
        )
        binary.succeed("systemctl stop adunata.service")
        assert_grants_role(binary, grant)
        store_invalid_comment_days(binary)
        assert_start_stops_with_65(binary)
        repair = guide_block("Change a setting while the server is down", "systemd-run")
        check_schema = repair.replace(unset_comment_days, "config http.public-url").replace("systemctl restart adunata\n", "")
        assert run_block(binary, check_schema) == "http://localhost:8080\n"
        query(binary, "ALTER TABLE _sqlx_migrations RENAME TO hidden_migrations")
        status, output = binary.execute(f"bash -c {shlex.quote(check_schema)} < /dev/null")
        assert status == 65, f"{status} for a schema that does not fit: {output}"
        query(binary, "ALTER TABLE hidden_migrations RENAME TO _sqlx_migrations")
        run_block(binary, repair)
        binary.wait_for_open_port(8080)
        assert_serves_adunata(binary)
        binary.succeed("stat --format '%U %a' /etc/adunata/database-password | grep -x 'root 600'")

    with subtest("Release binary refuses a database without TLS under sslmode=require"):
        binary.succeed(
            "sed -i 's#^ADNT_DATABASE_URL=.*#&?sslmode=require#' /etc/adunata/adunata.env",
            "systemctl restart adunata.service",
        )
        binary.wait_until_succeeds("systemctl show adunata.service --property=ExecMainStatus | grep -x ExecMainStatus=1")
        binary.succeed("journalctl -u adunata.service | grep 'database is not ready' | grep --quiet -i tls")
        binary.succeed("systemctl stop adunata.service")

    with subtest("Install as container"):
        container.wait_for_unit("postgresql.target")
        container.succeed("podman load --input ${image}")
        container_settings = (
            " --network host"
            " --env ADNT_HTTP_LISTEN_ADDRESS=127.0.0.1:8080"
            " --env ADNT_HTTP_PUBLIC_URL=http://localhost:8080"
            " --env ADNT_SMTP_HOST=127.0.0.1"
            " --env ADNT_SMTP_PORT=1465"
            " --env ADNT_SMTP_ENCRYPTION=tls"
            " --env 'ADNT_MAIL_SENDER=Adunata <adunata@example.org>'"
            " --env ADNT_LOCALIZATION_TIME_ZONE=Europe/Berlin"
            " --env ADNT_BOOTSTRAP_ORGANIZER_MAIL=organizer@example.org"
            " --env ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME=Ada"
            " --env ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME=Lovelace"
            " --health-cmd '[\"adunata\",\"healthcheck\"]'"
        )
        plain_database = " --env ADNT_DATABASE_URL=postgres://adunata@127.0.0.1/adunata"
        container.succeed("podman run --detach --name untrusting" + container_settings + plain_database + " adunata:latest")
        container.wait_for_open_port(8080)
        assert_serves_adunata(container)
        assert_serves_notices(container)

    with subtest("Image declares no healthcheck"):
        inspected = json.loads(container.succeed("podman image inspect adunata:latest"))[0]
        assert not inspected.get("Healthcheck"), inspected

    with subtest("Image ships a bundle of certificate authorities"):
        bundle = container.succeed(
            "podman image inspect adunata:latest --format '{{range .Config.Env}}{{println .}}{{end}}'"
            " | sed --quiet 's/^SSL_CERT_FILE=//p'"
        ).strip()
        assert bundle, "the image sets no SSL_CERT_FILE"
        root = container.succeed("podman image mount adunata:latest").strip()
        container.succeed(f"test -s {root}{bundle}")

    with subtest("Image ships the notices of its system packages"):
        licenses = f"{root}/share/licenses"
        container.succeed(f"test -s {licenses}/licenses.txt", f"test -s {licenses}/glibc/SOURCE", f"test -s {licenses}/glibc/LGPL-2.1.txt")
        container.succeed(f"grep --quiet 'pkg:nix/glibc@' {licenses}/sbom.cdx.json")

    with subtest("Image ships the license of Adunata"):
        container.succeed(f"cmp {licenses}/LICENSE ${release}/LICENSE")

    with subtest("Image rejects a mail server outside its bundle"):
        request_sign_in(container)
        container.wait_until_succeeds("podman logs untrusting 2>&1 | grep 'mail delivery failed' | grep --quiet 'encryption'", timeout=60)
        container.succeed("curl --fail --silent http://127.0.0.1:8025/api/v1/messages | grep --quiet '\"total\":0'")
        container.succeed("podman stop untrusting")
        container.succeed("sudo -u postgres psql -d adunata -c 'UPDATE delivery.messages SET next_attempt_at = now()'")

    with subtest("Image trusts the bundle that SSL_CERT_FILE names"):
        container.succeed(
            "podman run --detach --name trusting"
            " --volume ${testCertificates}/authority.crt:/authority.crt:ro"
            " --env SSL_CERT_FILE=/authority.crt"
            + container_settings + plain_database + " adunata:latest"
        )
        assert_mail_arrives(container)
        container.succeed("podman stop trusting")

    def run_container_with_database(url):
        return container.execute(
            "timeout 60 podman run --rm --volume ${testCertificates}/authority.crt:/authority.crt:ro"
            + container_settings + f" --env 'ADNT_DATABASE_URL={url}' adunata:latest 2>&1"
        )

    with subtest("Image refuses a database outside its bundle"):
        status, output = run_container_with_database("postgres://adunata@127.0.0.1/adunata?sslmode=verify-full")
        assert status == 1, output
        assert "UnknownIssuer" in output, output

    with subtest("Image trusts the database through the authority in sslrootcert"):
        container.succeed(
            "podman run --detach --name verifying --volume ${testCertificates}/authority.crt:/authority.crt:ro"
            + container_settings
            + " --env 'ADNT_DATABASE_URL=postgres://adunata@127.0.0.1/adunata?sslmode=verify-full&sslrootcert=/authority.crt'"
            + " adunata:latest"
        )
        container.wait_for_open_port(8080)
        assert_serves_adunata(container)
        assert database_connection_encrypted(container)
        container.succeed("podman stop verifying")

    with subtest("Image refuses a database whose certificate does not name the host"):
        status, output = run_container_with_database("postgres://adunata@localhost/adunata?sslmode=verify-full&sslrootcert=/authority.crt")
        assert status == 1, output
        assert "not valid for name" in output, output

    with subtest("Image checks only the authority under sslmode=verify-ca"):
        container.succeed(
            "podman run --detach --name verifying-authority --volume ${testCertificates}/authority.crt:/authority.crt:ro"
            + container_settings
            + " --env 'ADNT_DATABASE_URL=postgres://adunata@127.0.0.2/adunata?sslmode=verify-ca&sslrootcert=/authority.crt'"
            + " adunata:latest"
        )
        container.wait_for_open_port(8080)
        assert_serves_adunata(container)
        assert database_connection_encrypted(container)
        container.succeed("podman stop verifying-authority")

    with subtest("Commands of the guide for the container"):
        container.succeed("docker load --input ${image}", "cd /etc/adunata && docker compose up --detach")
        container.wait_for_open_port(8080)
        grant = guide_block("Recover organizer access", "docker compose exec")
        grant_while_down = guide_block("Recover organizer access", "docker compose run")
        add_second_organizer(container, grant)
        assert_commands_reach_running_service(
            container,
            "docker inspect --format '{{.State.StartedAt}}' $(docker ps --quiet)",
            grant,
            guide_block("Read and change settings", "docker compose exec"),
            [("http.public-url", "http://localhost:8080", "environment")],
        )
        container.succeed("cd /etc/adunata && docker compose stop")
        assert_grants_role(container, grant_while_down)
        store_invalid_comment_days(container)
        status, output = container.execute("cd /etc/adunata && timeout 60 docker compose run --rm adunata < /dev/null 2>&1")
        assert status == 65, output
        run_block(container, guide_block("Change a setting while the server is down", "docker compose run"))
        container.wait_for_open_port(8080)
        assert_serves_adunata(container)
        container.succeed("cd /etc/adunata && docker compose down")

    with subtest("Podman with systemd as the guide describes"):
        container.succeed("podman tag adunata:latest ghcr.io/kammerchor-wernigerode/adunata:latest", "mkdir -p /etc/containers/systemd")
        for text, file in [
            ("[Network]", "/etc/containers/systemd/adunata.network"),
            ("Description=Adunata", "/etc/containers/systemd/adunata.container"),
            ("ADNT_HTTP_PUBLIC_URL", "/etc/adunata/adunata.env"),
        ]:
            container.succeed(f"printf %s {shlex.quote(guide_block('Podman with systemd', text))} > {file}")
        container.succeed("printf 'Subnet=172.30.0.0/24\\nGateway=172.30.0.1\\n' >> /etc/containers/systemd/adunata.network")
        container.wait_until_succeeds("[ -z \"$(ss --tcp --all --numeric --no-header 'sport = :8080')\" ]", timeout=90)
        run_block(container, guide_block("Podman with systemd", "podman secret create"))
        assert_serves_adunata(container)
        assert_commands_reach_running_service(
            container,
            "systemctl show --property=MainPID adunata",
            f"podman exec adunata adunata grant-organizer {organizer}",
            guide_block("Run a command with Podman", "podman exec"),
            [("http.public-url", "https://adunata.example.org", "environment")],
        )
        command_while_down = guide_block("Run a command with Podman", "podman run")
        container.succeed("systemctl stop adunata.service")
        assert_grants_role(container, command_while_down.replace(unset_comment_days, f"grant-organizer {organizer}"))
        store_invalid_comment_days(container)
        assert_start_stops_with_65(container)
        container.succeed("systemctl is-failed adunata.service")
        run_block(container, command_while_down)
        assert_serves_adunata(container)
        container.succeed("systemctl stop adunata.service")

    with subtest("Container turns unhealthy without its database"):
        container.succeed("podman run --detach --name healthchecked" + container_settings + plain_database + " adunata:latest")
        container.wait_for_open_port(8080)
        container.succeed("podman healthcheck run healthchecked")
        container.succeed("systemctl stop postgresql.service")
        container.wait_until_succeeds(
            "rc=0; podman healthcheck run healthchecked </dev/null >/dev/null 2>&1 || rc=$?; [ $rc -eq 1 ]",
            timeout=60,
        )

    def query_nixos(sql):
        return query(nixos, sql)

    def stored_identifiers():
        return [
            query_nixos(f"SELECT id FROM {table} ORDER BY id").split()
            for table in ["delivery.messages", "roster.members"]
        ]

    def deliver_waiting_mail_now():
        query_nixos("UPDATE delivery.messages SET next_attempt_at = now()")

    with subtest("Back up and restore on NixOS"):
        nixos.succeed("systemctl stop mailpit.service")
        request_sign_in_without_mail_server(nixos)
        nixos.wait_until_succeeds(
            "sudo -u postgres psql -d adunata -tAc"
            " 'SELECT count(*) FROM delivery.messages WHERE sent_at IS NULL AND failed_at IS NULL AND attempts > 0' | grep -x 1",
            timeout=60,
        )
        nixos.succeed("install -m 0644 /dev/null adunata.dump")
        nixos.succeed(
            'dump=$(mktemp adunata.dump.XXXXXX) &&'
            ' sudo -u postgres pg_dump --format=custom adunata > "$dump" &&'
            ' mv -f "$dump" adunata.dump ||'
            ' { rm -f "$dump"; false; }'
        )
        nixos.succeed("stat --format=%a adunata.dump | grep -x 600")
        backed_up = stored_identifiers()

        nixos.succeed("systemctl start mailpit.service")
        nixos.wait_for_open_port(1465)
        deliver_waiting_mail_now()
        assert_mail_arrives(nixos)

        nixos.succeed(
            "install -m 0600 adunata.dump restore.dump",
            "systemctl stop adunata",
            "sudo -u postgres psql --command='ALTER DATABASE adunata RENAME TO adunata_before_restore'",
            "sudo -u postgres createdb --owner=adunata adunata",
            "sudo -u postgres pg_restore --single-transaction --no-owner --no-privileges --role=adunata --dbname=adunata < restore.dump",
        )
        deliver_waiting_mail_now()
        nixos.succeed("systemctl start adunata")
        nixos.wait_for_open_port(8080)
        assert_serves_adunata(nixos)
        restored = stored_identifiers()
        assert restored == backed_up, f"{restored} instead of {backed_up}"
        foreign = query_nixos(
            "SELECT nspname FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname NOT IN ('information_schema', 'public') AND nspowner <> 'adunata'::regrole"
            " UNION ALL SELECT oid::regclass::text FROM pg_class WHERE relnamespace::regnamespace::text !~ '^(pg_|information_schema)' AND relowner <> 'adunata'::regrole"
        )
        assert foreign == "", f"adunata does not own {foreign}"
        assert_mail_arrives(nixos, total=2)
        nixos.succeed("sudo -u postgres dropdb adunata_before_restore")

    with subtest("Commands of the guide on NixOS"):
        grant = guide_block("Recover organizer access", "/proc/$pid/environ")
        add_second_organizer(nixos, grant)
        assert_commands_reach_running_service(
            nixos,
            "systemctl show --property=MainPID adunata",
            grant,
            guide_block("Read and change settings", "/proc/$pid/environ"),
            [
                ("ensemble.name", "100 %Lindenhall", "environment"),
                ("legal.imprint-url", "https://choir.example.org/imprint", "configuration file"),
            ],
        )
        repair = guide_block("Change a setting while the server is down", "ExecStartPre")
        assert unset_comment_days in repair, f"the block for NixOS lacks {unset_comment_days!r}"
        nixos.succeed("systemctl stop adunata.service")
        assert_grants_role(nixos, repair.replace(unset_comment_days, f"grant-organizer {organizer}"))
        store_invalid_comment_days(nixos)
        assert_start_stops_with_65(nixos)
        check_schema = guide_block("Find the cause of status 65", "ExecMainStatus")
        assert run_block(nixos, check_schema) == "0\n"
        query(nixos, "ALTER TABLE _sqlx_migrations RENAME TO hidden_migrations")
        assert run_block(nixos, check_schema) == "65\n"
        obstacle_file = "/run/systemd/system/adunata.service.d/obstacle.conf"
        for obstacle in ["[Unit]\\nRequires=missing.service", "[Service]\\nExecStartPre=/run/current-system/sw/bin/false"]:
            nixos.succeed("systemctl reset-failed adunata.service", f"printf '{obstacle}\\n' > {obstacle_file}")
            assert run_block(nixos, check_schema) == "", f"the check reports a status although it did not run because of {obstacle}"
        nixos.succeed(
            "binary=$(systemctl cat adunata | sed -n 's/^ExecStart=\\(.*\\) serve$/\\1/p')"
            f" && printf '[Service]\\nExecStart=\\nExecStart=%s --config %%d/configuration serve --dev\\n' \"$binary\" > {obstacle_file}"
        )
        query(nixos, "ALTER TABLE hidden_migrations RENAME TO _sqlx_migrations")
        nixos.succeed("systemctl reset-failed adunata.service")
        assert run_block(nixos, check_schema) == "0\n", "the check fails for an ExecStart of the operator"
        nixos.succeed(f"rm {obstacle_file}")
        nixos.succeed("systemctl reset-failed adunata.service")
        run_block(nixos, repair)
        nixos.wait_for_open_port(8080)
        assert_serves_adunata(nixos)

    def curl_through_proxy(trust, client, path, options=""):
        return (
            f"curl --fail --silent {trust} --interface {client}"
            f" --resolve adunata.example.org:443:127.0.0.1 {options} https://adunata.example.org{path}"
        )

    def entry_page_headers(output):
        status, *lines = output.strip().splitlines()
        assert status.split()[1] == "200", output
        pairs = [line.split(": ", 1) for line in lines]
        return {
            name: [re.sub(r"'nonce-[^']+'", "'nonce'", value) for key, value in pairs if key.lower() == name]
            for name in ["strict-transport-security", "content-security-policy"]
        }

    def assert_proxy_keeps_policy_and_sets_hsts(machine, trust, client):
        machine.wait_until_succeeds(curl_through_proxy(trust, client, "/api/health"), timeout=60)
        head = "--dump-header - --output /dev/null"
        direct = entry_page_headers(machine.succeed(f"curl --fail --silent {head} http://127.0.0.1:8080/"))
        proxied = entry_page_headers(machine.succeed(curl_through_proxy(trust, client, "/", head)))
        assert direct["strict-transport-security"] == [], direct
        assert len(proxied["strict-transport-security"]) == 1, proxied
        assert re.search(r"max-age=[1-9]", proxied["strict-transport-security"][0]), proxied
        assert len(direct["content-security-policy"]) == 1, direct
        assert proxied["content-security-policy"] == direct["content-security-policy"], f"{proxied} instead of {direct}"

    def assert_proxy_redirects_to_https(machine):
        target = machine.succeed(
            "curl --silent --output /dev/null --write-out '%{redirect_url}'"
            " --resolve adunata.example.org:80:127.0.0.1 http://adunata.example.org/members"
        )
        assert target == "https://adunata.example.org/members", target

    def link_request(trust, client, mail):
        body = json.dumps({"mail": mail})
        options = f"-H 'content-type: application/json' -d '{body}' --output /dev/null --write-out '%{{http_code}}\\n'"
        return curl_through_proxy(trust, client, "/api/sign-in-requests", options)

    def assert_proxy_of_the_guide(machine, trust, client):
        assert_proxy_keeps_policy_and_sets_hsts(machine, trust, client)
        assert_proxy_redirects_to_https(machine)
        assert machine.succeed(link_request(trust, client, "nobody@example.org")).strip() == "202"

    def assert_rate_limit_for_each_client(machine, trust, client, other_client):
        def queued():
            return int(query(machine, "SELECT count(*) FROM delivery.messages"))

        query(machine, "DELETE FROM access.sign_in_links")
        before = queued()
        unknown = link_request(trust, client, "nobody@example.org")
        organizer_beyond_limit = link_request(trust, client, "organizer@example.org")
        _, output = machine.execute(
            f"for request in $(seq 20); do {unknown}; done; for request in $(seq 5); do {organizer_beyond_limit}; done"
        )
        within_limit, beyond_limit = output.split()[:20], output.split()[20:]
        assert within_limit == ["202"] * 20, output
        assert "429" in beyond_limit, output
        accepted = beyond_limit.count("202")
        assert accepted <= 1, output
        assert queued() == before + accepted, "nginx passed on a request beyond the limit"
        assert machine.succeed(link_request(trust, other_client, "organizer@example.org")).strip() == "202"
        assert queued() == before + accepted + 1, "clients share one limit"

    def start_nginx(servers):
        nginx_configuration = "events {}\nhttp {\n" + servers + "}\n"
        nixos.succeed(
            f"printf %s {shlex.quote(nginx_configuration)} > /etc/adunata/nginx.conf",
            "systemd-run --unit=nginx --collect $(type -P nginx) -c /etc/adunata/nginx.conf -g 'daemon off;'",
        )

    with subtest("Caddy of the guide"):
        caddyfile = "{\n  local_certs\n  skip_install_trust\n}\n" + guide_block("Reverse proxy", "reverse_proxy")
        nixos.succeed(
            f"printf %s {shlex.quote(caddyfile)} > /etc/adunata/Caddyfile",
            "systemd-run --unit=caddy --setenv=HOME=/root --setenv=XDG_DATA_HOME=/var/lib/caddy"
            " $(type -P caddy) run --adapter caddyfile --config /etc/adunata/Caddyfile",
        )
        assert_proxy_of_the_guide(nixos, "--cacert /var/lib/caddy/caddy/pki/authorities/local/root.crt", "127.0.0.2")
        nixos.succeed("systemctl stop caddy.service")

    with subtest("nginx of the guide"):
        servers = guide_block("nginx", "ssl_certificate")
        nixos.succeed(
            "install -D -m 0644 ${testCertificates}/nginx.crt /etc/ssl/adunata/fullchain.pem",
            "install -D -m 0600 ${testCertificates}/nginx.key /etc/ssl/adunata/privkey.pem",
            "mkdir -p /var/log/nginx",
        )
        start_nginx(servers)
        assert_proxy_of_the_guide(nixos, "--cacert ${testCertificates}/authority.crt", "127.0.0.4")
        nixos.succeed("systemctl stop nginx.service")

    with subtest("Rate limit of the guide in nginx"):
        location = "  location / {"
        assert servers.count(location) == 1, servers
        start_nginx(
            guide_block("Rate limit", "limit_req_zone")
            + servers.replace(location, guide_block("Rate limit", "limit_req_status") + location)
        )
        trust = "--cacert ${testCertificates}/authority.crt"
        assert_proxy_of_the_guide(nixos, trust, "127.0.0.6")
        assert_rate_limit_for_each_client(nixos, trust, "127.0.0.4", "127.0.0.5")

    with subtest("nginx module of the guide"):
        assert guide_block("nginx", "virtualHosts") == Path("${./guide/nginx.nix}").read_text()
        assert_proxy_of_the_guide(prebuilt, "--insecure", "127.0.0.2")

    with subtest("Stop gracefully"):
        nixos.succeed("systemctl stop adunata.service")
        nixos.succeed("systemctl show adunata.service --property=ExecMainStatus | grep -x ExecMainStatus=0")

    with subtest("Invalid configuration leaves the service stopped"):
        for machine in [nixos, binary]:
            machine.succeed(
                "mkdir -p /run/systemd/system/adunata.service.d",
                "printf '[Service]\\nEnvironment=ADNT_CONFIG_FILE=/nonexistent/adunata.toml\\n' > /run/systemd/system/adunata.service.d/invalid.conf",
                "systemctl daemon-reload",
                "systemctl restart adunata.service || true",
            )
            machine.wait_until_succeeds("systemctl is-failed adunata.service", timeout=30)
            machine.succeed(
                "systemctl show adunata.service --property=ExecMainStatus | grep -x ExecMainStatus=78",
                "sleep 7",
                "systemctl is-failed adunata.service",
                "systemctl show adunata.service --property=NRestarts | grep -x NRestarts=0",
            )
  '';
}
