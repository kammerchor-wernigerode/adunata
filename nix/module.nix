package:
{
  config,
  lib,
  pkgs,
  ...
}:
let
  cfg = config.services.adunata;
  localDatabaseUrl = "postgres:///adunata?host=/run/postgresql&user=adunata";
  emptyVariables = lib.filter (
    name: lib.hasPrefix "ADNT_" name && config.systemd.services.adunata.environment.${name} == ""
  ) (lib.attrNames config.systemd.services.adunata.environment);
in
{
  options.services.adunata = {
    enable = lib.mkEnableOption "Adunata, a web application for choirs and instrumental ensembles";

    package = lib.mkOption {
      type = lib.types.package;
      default = package pkgs;
      defaultText = lib.literalExpression "the package of this flake";
      description = "The Adunata package to run.";
    };

    configFile = lib.mkOption {
      type = lib.types.nullOr lib.types.path;
      default = null;
      example = "/etc/adunata/adunata.toml";
      description = "Configuration file in TOML. It may belong to root with mode 0600. An option of this module, including its default, wins over the same key in the file. Give the path of a file with a secret as a string, because a path literal copies the file into the Nix store, where every local user can read it.";
    };

    http = {
      publicUrl = lib.mkOption {
        type = lib.types.str;
        example = "https://adunata.example.org";
        description = "The address under which people reach the instance. Every link in a mail starts with it.";
      };

      listenAddress = lib.mkOption {
        type = lib.types.str;
        default = "127.0.0.1:8080";
        description = "Address and port on which Adunata accepts HTTP requests. Put a reverse proxy with HTTPS in front of it.";
      };

      trustedProxies = lib.mkOption {
        type = lib.types.listOf lib.types.str;
        default = [
          "127.0.0.1/32"
          "::1/128"
        ];
        description = "Networks in CIDR notation of the reverse proxies whose X-Forwarded-For header Adunata trusts.";
      };
    };

    database = {
      createLocally = lib.mkOption {
        type = lib.types.bool;
        default = true;
        description = "Whether to create a local PostgreSQL database and connect to it through its Unix socket.";
      };

      url = lib.mkOption {
        type = lib.types.str;
        default = localDatabaseUrl;
        description = "The PostgreSQL connection. Keep the password out of it and use passwordFile.";
      };

      passwordFile = lib.mkOption {
        type = lib.types.nullOr lib.types.path;
        default = null;
        description = "File that holds the database password.";
      };
    };

    smtp = {
      host = lib.mkOption {
        type = lib.types.str;
        description = "Host name of the mail server.";
      };

      port = lib.mkOption {
        type = lib.types.port;
        default = 587;
        description = "Port of the mail server.";
      };

      encryption = lib.mkOption {
        type = lib.types.enum [
          "starttls"
          "tls"
          "none"
        ];
        default = "starttls";
        description = "How Adunata protects the connection to the mail server.";
      };

      helloName = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        example = "adunata.example.org";
        description = "Name that Adunata gives to the mail server in EHLO, a domain name or an address literal. When null, the configuration file can set it. Without a value Adunata sends the host name of the system.";
      };

      username = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        description = "User name at the mail server.";
      };

      passwordFile = lib.mkOption {
        type = lib.types.nullOr lib.types.path;
        default = null;
        description = "File that holds the password at the mail server.";
      };
    };

    mail = {
      sender = lib.mkOption {
        type = lib.types.str;
        example = "Adunata <adunata@example.org>";
        description = "The sender of every mail.";
      };

      retryHours = lib.mkOption {
        type = lib.types.ints.between 1 168;
        default = 24;
        description = "How many hours a mail waits for the mail server before Adunata marks it as failed.";
      };
    };

    localization = {
      defaultLanguage = lib.mkOption {
        type = lib.types.nullOr (
          lib.types.enum [
            "de"
            "en"
          ]
        );
        default = null;
        description = "Language of the first organizer and of members that grant-organizer creates. When null, the configuration file, the page Settings or adunata config can set it. Without a value it is en.";
      };

      timeZone = lib.mkOption {
        type = lib.types.str;
        example = "Europe/Berlin";
        description = "IANA time zone of the instance in the form Area/City, or UTC. It decides which day is today and is the default for the times of a gathering.";
      };
    };

    retention = {
      commentDays = lib.mkOption {
        type = lib.types.nullOr (lib.types.either lib.types.ints.unsigned (lib.types.enum [ "never" ]));
        default = null;
        description = "Days after the last day of a gathering until Adunata clears the comments of its responses, or never. When null, the configuration file, the page Settings or adunata config can set it. Without a value it is 30 days.";
      };

      responseDays = lib.mkOption {
        type = lib.types.nullOr (lib.types.either lib.types.ints.unsigned (lib.types.enum [ "never" ]));
        default = null;
        description = "Days after the last day of a gathering until Adunata deletes its invitations and responses, or never. When null, the configuration file, the page Settings or adunata config can set it. Without a value it is 365 days.";
      };
    };

    legal = {
      privacyUrl = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        example = "https://choir.example.org/privacy";
        description = "Address of the privacy notice that every page and every invitation mail links. When null, the configuration file, the page Settings or adunata config can set it.";
      };

      imprintUrl = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        example = "https://choir.example.org/imprint";
        description = "Address of the imprint that every page and every invitation mail links. When null, the configuration file, the page Settings or adunata config can set it.";
      };
    };

    contact.mail = lib.mkOption {
      type = lib.types.nullOr lib.types.str;
      default = null;
      example = "orga@example.org";
      description = "Contact mail address of the instance. Answers to a mail of Adunata go to this address, and the page of an invalid personal link shows it publicly. Use one that only organizers read and no mailing list of the members, because an answer can quote a personal link, which works without a password. Adunata does not start with an address that has characters outside ASCII before the at sign. When null, the configuration file, the page Settings or adunata config can set it.";
    };

    ensemble.name = lib.mkOption {
      type = lib.types.nullOr lib.types.str;
      default = null;
      example = "Vocal Ensemble Lindenhall";
      description = "Name of the ensemble that pages and mails show in place of Adunata. It is public. When null, the configuration file, the page Settings or adunata config can set it.";
    };

    bootstrap = {
      organizerMail = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        description = "Mail address of the member whom Adunata makes organizer when the instance has no active organizer.";
      };

      organizerFirstName = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        description = "First name of the first organizer. Required with organizerMail.";
      };

      organizerLastName = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        description = "Last name of the first organizer. Required with organizerMail.";
      };
    };
  };

  config = lib.mkIf cfg.enable {
    assertions = [
      {
        assertion =
          let
            unset = map (option: option == null) [
              cfg.bootstrap.organizerMail
              cfg.bootstrap.organizerFirstName
              cfg.bootstrap.organizerLastName
            ];
          in
          lib.all lib.id unset || !lib.any lib.id unset;
        message = "services.adunata.bootstrap needs organizerMail, organizerFirstName and organizerLastName together or none of them.";
      }
      {
        assertion = cfg.configFile == null || emptyVariables == [ ];
        message = "services.adunata.configFile needs a value in every option that is set, because Adunata takes an empty variable as not set and the file would win over it. Empty: ${lib.concatStringsSep ", " emptyVariables}.";
      }
    ];

    services.postgresql = lib.mkIf cfg.database.createLocally {
      enable = true;
      ensureDatabases = [ "adunata" ];
      ensureUsers = [
        {
          name = "adunata";
          ensureDBOwnership = true;
        }
      ];
    };

    systemd.services.adunata = {
      description = "Adunata";
      wantedBy = [ "multi-user.target" ];
      wants = [ "network-online.target" ];
      after = [ "network-online.target" ] ++ lib.optional cfg.database.createLocally "postgresql.target";
      requires = lib.optional cfg.database.createLocally "postgresql.target";

      environment = {
        ADNT_HTTP_PUBLIC_URL = cfg.http.publicUrl;
        ADNT_HTTP_LISTEN_ADDRESS = cfg.http.listenAddress;
        ADNT_HTTP_TRUSTED_PROXIES = lib.concatStringsSep "," cfg.http.trustedProxies;
        ADNT_DATABASE_URL = cfg.database.url;
        ADNT_SMTP_HOST = cfg.smtp.host;
        ADNT_SMTP_PORT = toString cfg.smtp.port;
        ADNT_SMTP_ENCRYPTION = cfg.smtp.encryption;
        ADNT_MAIL_SENDER = cfg.mail.sender;
        ADNT_MAIL_RETRY_HOURS = toString cfg.mail.retryHours;
        ADNT_LOCALIZATION_TIME_ZONE = cfg.localization.timeZone;
      }
      // lib.optionalAttrs (cfg.localization.defaultLanguage != null) {
        ADNT_LOCALIZATION_DEFAULT_LANGUAGE = cfg.localization.defaultLanguage;
      }
      // lib.optionalAttrs (cfg.retention.commentDays != null) {
        ADNT_RETENTION_COMMENT_DAYS = toString cfg.retention.commentDays;
      }
      // lib.optionalAttrs (cfg.retention.responseDays != null) {
        ADNT_RETENTION_RESPONSE_DAYS = toString cfg.retention.responseDays;
      }
      // lib.optionalAttrs (cfg.smtp.helloName != null) {
        ADNT_SMTP_HELLO_NAME = cfg.smtp.helloName;
      }
      // lib.optionalAttrs (cfg.smtp.username != null) { ADNT_SMTP_USERNAME = cfg.smtp.username; }
      // lib.optionalAttrs (cfg.legal.privacyUrl != null) {
        ADNT_LEGAL_PRIVACY_URL = cfg.legal.privacyUrl;
      }
      // lib.optionalAttrs (cfg.legal.imprintUrl != null) {
        ADNT_LEGAL_IMPRINT_URL = cfg.legal.imprintUrl;
      }
      // lib.optionalAttrs (cfg.contact.mail != null) { ADNT_CONTACT_MAIL = cfg.contact.mail; }
      // lib.optionalAttrs (cfg.ensemble.name != null) {
        ADNT_ENSEMBLE_NAME = lib.replaceStrings [ "%" ] [ "%%" ] cfg.ensemble.name;
      }
      // lib.optionalAttrs (cfg.bootstrap.organizerMail != null) {
        ADNT_BOOTSTRAP_ORGANIZER_MAIL = cfg.bootstrap.organizerMail;
        ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME = cfg.bootstrap.organizerFirstName;
        ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME = cfg.bootstrap.organizerLastName;
      }
      // lib.optionalAttrs (cfg.database.passwordFile != null) {
        ADNT_DATABASE_PASSWORD_FILE = "%d/database-password";
      }
      // lib.optionalAttrs (cfg.smtp.passwordFile != null) {
        ADNT_SMTP_PASSWORD_FILE = "%d/smtp-password";
      }
      // lib.optionalAttrs (cfg.configFile != null) {
        ADNT_CONFIG_FILE = "%d/configuration";
      };

      serviceConfig = {
        ExecStart = "${lib.getExe cfg.package} serve";
        Restart = "on-failure";
        RestartSec = 5;
        RestartPreventExitStatus = "65 78";
        DynamicUser = true;
        User = "adunata";
        LoadCredential =
          lib.optional (cfg.database.passwordFile != null) "database-password:${cfg.database.passwordFile}"
          ++ lib.optional (cfg.smtp.passwordFile != null) "smtp-password:${cfg.smtp.passwordFile}"
          ++ lib.optional (cfg.configFile != null) "configuration:${cfg.configFile}";
        UMask = "0077";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        PrivateDevices = true;
        ProtectClock = true;
        ProtectHostname = true;
        ProtectKernelLogs = true;
        ProtectKernelModules = true;
        ProtectKernelTunables = true;
        ProtectControlGroups = true;
        RestrictAddressFamilies = [
          "AF_INET"
          "AF_INET6"
          "AF_UNIX"
        ];
        RestrictNamespaces = true;
        RestrictRealtime = true;
        LockPersonality = true;
        MemoryDenyWriteExecute = true;
        SystemCallArchitectures = "native";
        SystemCallFilter = [
          "@system-service"
          "~@privileged @resources"
        ];
        CapabilityBoundingSet = "";
      };
    };
  };
}
