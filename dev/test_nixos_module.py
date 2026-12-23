import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

READABLE_BY_EVERY_USER = "The value would land in the Nix store and in the unit, where every local user can read it. passwordFile covers it."
REFUSED_BY_SERVE = "Only serve --dev accepts it, and the module starts serve without --dev."

WITHOUT_OPTION = {
    "ADNT_DATABASE_PASSWORD": READABLE_BY_EVERY_USER,
    "ADNT_SMTP_PASSWORD": READABLE_BY_EVERY_USER,
    "ADNT_MAIL_CONFINE": REFUSED_BY_SERVE,
    "ADNT_MAIL_CONFINE_TO": REFUSED_BY_SERVE,
}


def documented_variables(reference):
    settings = reference.partition("\n## Settings\n")[2].partition("\n## ")[0]
    rows = [line.split("|") for line in settings.splitlines() if line.startswith("|")]
    return [cells[3].strip(" `") for cells in rows[2:]]


def problems_of(reference, module, without_option):
    documented = documented_variables(reference)
    if not documented:
        return ["The table under Settings in the configuration reference names no variable."]
    assigned = set(re.findall(r"(?:^|[{;])\s*(ADNT_[A-Z0-9_]+)\s*=(?!=)", module, re.MULTILINE))
    problems = [
        f"nix/module.nix lacks {variable}. Add an option that sets it or add it with a reason to WITHOUT_OPTION in dev/test_nixos_module.py."
        for variable in documented
        if variable not in assigned and variable not in without_option
    ]
    if "ADNT_CONFIG_FILE" not in assigned:
        problems.append("nix/module.nix lacks ADNT_CONFIG_FILE. Add an option for the configuration file that sets it.")
    for variable in without_option:
        if variable not in documented:
            problems.append(f"WITHOUT_OPTION names {variable}, which the configuration reference lacks. Remove it there.")
        if variable in assigned:
            problems.append(f"WITHOUT_OPTION names {variable}, which nix/module.nix sets. Remove it there.")
    return problems


REFERENCE = """# Configuration

## Settings

|Table|Key|Variable|Required|
|-|-|-|-|
|`smtp`|`host`|`ADNT_SMTP_HOST`|yes|
|`smtp`|`password`|`ADNT_SMTP_PASSWORD`|no|

## Certificate authorities

|Variable|Meaning|
|-|-|
|`SSL_CERT_FILE`|Path|
"""

MODULE = """
ADNT_SMTP_HOST = cfg.smtp.host;
ADNT_CONFIG_FILE = "%d/configuration";
"""

EXCEPTIONS = {"ADNT_SMTP_PASSWORD": "A reason."}


class NixosModule(unittest.TestCase):
    def assert_one_problem(self, problems, *parts):
        self.assertEqual(len(problems), 1, problems)
        for part in parts:
            self.assertIn(part, problems[0])

    def test_the_module_covers_the_configuration_reference(self):
        reference = (ROOT / "docs/operating/configuration.md").read_text(encoding="utf-8")
        module = (ROOT / "nix/module.nix").read_text(encoding="utf-8")
        self.assertEqual(problems_of(reference, module, WITHOUT_OPTION), [])

    def test_a_setting_is_covered_by_an_option_or_an_exception(self):
        self.assertEqual(problems_of(REFERENCE, MODULE, EXCEPTIONS), [])

    def test_a_setting_without_option_and_exception_fails(self):
        module = MODULE.replace("ADNT_SMTP_HOST", "ADNT_SMTP_HOST_NAME")
        self.assert_one_problem(problems_of(REFERENCE, module, EXCEPTIONS), "lacks ADNT_SMTP_HOST.", "WITHOUT_OPTION")

    def test_a_comparison_or_a_text_with_the_variable_is_no_assignment(self):
        for text in ("ADNT_SMTP_HOST == null", 'message = "Set ADNT_SMTP_HOST = host.";'):
            module = MODULE.replace("ADNT_SMTP_HOST = cfg.smtp.host;", text)
            self.assert_one_problem(problems_of(REFERENCE, module, EXCEPTIONS), "lacks ADNT_SMTP_HOST.")

    def test_a_module_without_the_configuration_file_fails(self):
        module = MODULE.replace("ADNT_CONFIG_FILE", "ADNT_OTHER")
        self.assert_one_problem(problems_of(REFERENCE, module, EXCEPTIONS), "lacks ADNT_CONFIG_FILE")

    def test_an_exception_that_the_reference_lacks_fails(self):
        exceptions = EXCEPTIONS | {"ADNT_GONE": "A reason."}
        self.assert_one_problem(problems_of(REFERENCE, MODULE, exceptions), "ADNT_GONE", "reference lacks")

    def test_an_exception_that_the_module_sets_fails(self):
        module = MODULE + "ADNT_SMTP_PASSWORD = cfg.smtp.password;\n"
        self.assert_one_problem(problems_of(REFERENCE, module, EXCEPTIONS), "ADNT_SMTP_PASSWORD", "nix/module.nix sets")

    def test_a_reference_without_a_table_of_settings_fails(self):
        reference = REFERENCE.replace("## Settings", "## Options")
        self.assert_one_problem(problems_of(reference, MODULE, EXCEPTIONS), "names no variable")


if __name__ == "__main__":
    unittest.main()
