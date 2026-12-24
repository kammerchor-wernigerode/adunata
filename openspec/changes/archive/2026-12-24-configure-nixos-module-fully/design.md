# Design

## Context

See [proposal.md](proposal.md) for the motivation. `nix/module.nix` turns each option into a variable in `systemd.services.adunata.environment`. Optional settings join through `lib.optionalAttrs` when they are not null. The service runs as a dynamic user under `ProtectSystem=strict`, so password files reach it through `LoadCredential`, and the variable holds a path with the specifier `%d`.

`factory/checks.sh` cannot change in this work. Without Nix it runs every `dev/test_*.py`. With Nix it builds the target `integration`, whose check `scriptTests` runs the same files on the whole tree. CI also runs `scriptTests` when a pull request changes only documentation.

## Goals / Non-Goals

**Goals:**

- The next setting of the reference cannot miss the module unnoticed.
- The check runs in every place that runs the checks today, without a new entry in the flake, the workflow or the script.

**Non-Goals:**

- An option for free settings that the module turns into a configuration file.
- Making required options optional, so that the file alone could configure the service.
- Comparing defaults, types or descriptions of the options with the reference.
- An option for `SSL_CERT_FILE` or `SSL_CERT_DIR`. They stand outside the table of settings, and `security.pki` covers the trust store on NixOS.
- Changing how Adunata behaves on NixOS when no configuration file is named.

## Decisions

### Options `ensemble.name` and `configFile`

`ensemble.name` follows the table and key of the reference like every other option and has the type `nullOr str` with the default `null`. `configFile` has the type `nullOr path` with the default `null`, like `passwordFile`. Limits such as the 60 characters stay with the server, which already checks them at the start.

systemd expands `%` in `Environment=`, and NixOS does not escape it, because the module itself relies on `%d`. The name is free text, so the module doubles each `%` in it with `lib.replaceStrings`. Without that, systemd changes a name such as `100 %Lindenhall`, because it replaces `%L` with the directory for logs. It keeps a `%` that starts no specifier, so the test needs a name with one.

This needs no record, because the subject is the deployment on NixOS, which section 7 of the architecture documentation holds.

### The configuration file arrives as a systemd credential

`LoadCredential` gets `configuration:<path>`, and `ADNT_CONFIG_FILE` is `%d/configuration`. systemd reads the file as root, so it can hold secrets, belong to root and lie anywhere on the host. This is how the module passes passwords already.

Passing the path itself was the alternative. The dynamic user could then read only a file that every user may read, which rules out a file with a secret. `--config` in `ExecStart` would work too, but would leave `ADNT_CONFIG_FILE` unset for no gain.

Files that the configuration file names, such as `password-file`, do not become credentials, because the module does not read the file. The guide sends the operator to the `passwordFile` options for those.

This needs no record. The row for NixOS in section 7 names the credentials and gains the file.

### An option beats the file, also through its default

The environment wins over the file by the existing rule. The module always sets the variables of its required options and of options with a default, so the file cannot change those. The description of `configFile` and the guide say so. The guide names the keys that have no effect with their tables. The file is therefore useful for the optional settings and for secrets.

The two options of `retention` are the exception. Their defaults delete data, so a file with `comment-days = "never"` would lose comments after 30 days without a warning. Their default is therefore `null`, which leaves the variable out, and the file decides. Without a value in the file the server applies the same 30 and 365 days as before. The other defaults delete nothing and stay in the module.

Adunata takes an empty variable as not set, so an option with an empty value, such as `http.trustedProxies = [ ]`, would lose against the file. Adunata would then trust proxies that the option leaves out. An assertion of the module therefore refuses an empty variable of Adunata when `configFile` is set and names the variable. Without a file nothing changes, so an existing configuration still evaluates. Types that refuse empty values were the alternative. They would break such an existing configuration for no gain.

Leaving a variable out when its option has the default value was the alternative. It would make a value in the file win or lose depending on whether the operator wrote down the default, and it would change what the module does today.

This needs no record, because [ADR 0014](../../../../docs/decisions/0014-optional-configuration-file-in-toml.md) and the section on configuration in section 8 already hold the order of the sources, and this changes neither.

### Four settings stay without an option

|Setting|Reason|
|-|-|
|`ADNT_DATABASE_PASSWORD`|The value would land in the Nix store and in the unit, where every local user can read it. `database.passwordFile` covers it.|
|`ADNT_SMTP_PASSWORD`|The same, and `smtp.passwordFile` covers it.|
|`ADNT_MAIL_CONFINE`|Only `serve --dev` accepts it, and the module starts `serve` without `--dev`, which exits with 78.|
|`ADNT_MAIL_CONFINE_TO`|The same.|

The issue asks for an option for each setting. An option for these four would leak a secret or stop the service, so the check lists them with these reasons. This needs no record, because it follows from the rules for secrets and confinement that already exist.

### The check is one test that compares two texts

`dev/test_nixos_module.py` reads the variables from the table under "Settings" in `docs/operating/configuration.md` and the names that `nix/module.nix` assigns, such as `ADNT_SMTP_HOST =`. A comparison or a text that names a variable is no assignment. The exceptions are a dictionary from variable to reason in the same file. One function takes both texts and returns the problems:

- The reference names a variable that the module neither assigns nor excepts. The message names the variable and both ways out, an option in the module or an exception with a reason.
- The module does not assign `ADNT_CONFIG_FILE`, which the reference describes outside the table.
- An exception names a variable that the reference lacks or that the module assigns, so the list cannot go stale.
- The table yields no variable at all, so a new layout of the reference cannot turn the check off.

One test runs the function on the real files and shows the problems in its failure. The others run it on short texts. The file needs only the standard library.

Evaluating the module with Nix was the alternative. It would be exact, but it cannot run without Nix. A script of its own with a call in `factory/checks.sh` and a check in the flake, like `dev/structure.py`, was another. It adds three places for a comparison that the discovery of tests already runs everywhere.

The check is tooling, so it needs neither a record nor a place in the architecture documentation.

### Architecture documentation

Only section 7 changes. The row for NixOS in [`docs/arc42/07-deployment-view.md`](../../../../docs/arc42/07-deployment-view.md) says that passwords and an optional configuration file arrive as systemd credentials.

## Risks / Trade-offs

- [The check compares names, so an assignment with a wrong value passes] → The VM test proves both new options through the running service. Each existing option stays as proven as it is today.
- [A path literal in Nix copies the file into the store, where every local user can read it] → The description and the guide say to give the path of a file with a secret as a string.
- [A changed file outside the store changes no unit, so NixOS does not restart the service] → The guide says to restart Adunata after such a change.
- [The named file is missing] → systemd fails the start before Adunata runs and tries again every five seconds, as with a missing password file today.
