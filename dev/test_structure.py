import shutil
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import structure

ROOT = Path(__file__).resolve().parent.parent


def copy_of_the_tree(target):
    (target / "docs/arc42").mkdir(parents=True)
    shutil.copy(ROOT / "docs/arc42/05-building-block-view.md", target / "docs/arc42/05-building-block-view.md")
    server = ROOT / "server"
    for manifest in server.rglob("Cargo.toml"):
        if "target" in manifest.relative_to(server).parts:
            continue
        folder = manifest.parent.relative_to(server)
        (target / "server" / folder).mkdir(parents=True, exist_ok=True)
        shutil.copy(manifest, target / "server" / folder / "Cargo.toml")
        shutil.copytree(manifest.parent / "src", target / "server" / folder / "src")


class Structure(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        copy_of_the_tree(self.root)

    def tearDown(self):
        self.directory.cleanup()

    def append(self, path, text):
        file = self.root / path
        file.write_text(file.read_text(encoding="utf-8") + text, encoding="utf-8")

    def replace(self, path, old, new):
        file = self.root / path
        text = file.read_text(encoding="utf-8")
        self.assertIn(old, text)
        file.write_text(text.replace(old, new), encoding="utf-8")

    def problem(self, *names):
        problems = structure.problems_of(self.root)
        found = [problem for problem in problems if all(name in problem for name in names)]
        self.assertEqual(len(found), 1, problems)
        return found[0]

    def test_the_tree_as_it_is_follows_the_rules(self):
        self.assertEqual(structure.problems_of(self.root), [])

    def test_a_domain_that_depends_on_an_adapter_crate_fails(self):
        self.append("server/roster/domain/Cargo.toml", "\n[dev-dependencies]\nroster-adapters.workspace = true\n")
        problem = self.problem("roster-domain depends on roster-adapters")
        self.assertIn("Let the binary wire roster-adapters", problem)

    def test_a_dependency_under_another_name_fails(self):
        self.append("server/roster/domain/Cargo.toml", '\n[dev-dependencies]\nstore = { package = "roster-adapters", path = "../adapters" }\n')
        self.problem("roster-domain depends on roster-adapters")

    def test_a_dependency_that_the_workspace_names_otherwise_fails(self):
        self.replace("server/Cargo.toml", 'roster-adapters = { path = "roster/adapters" }', 'roster-adapters = { path = "roster/adapters" }\nstore = { path = "roster/adapters", package = "roster-adapters" }')
        self.append("server/roster/domain/Cargo.toml", "\n[dev-dependencies]\nstore.workspace = true\n")
        self.problem("roster-domain depends on roster-adapters")

    def test_a_dependency_for_one_target_fails(self):
        self.append("server/roster/domain/Cargo.toml", "\n[target.'cfg(unix)'.dependencies]\nroster-adapters.workspace = true\n")
        self.problem("roster-domain depends on roster-adapters")

    def test_an_adapter_crate_against_the_context_map_fails(self):
        self.replace("server/roster/adapters/Cargo.toml", "roster-domain.workspace = true", "roster-domain.workspace = true\naccess-application.workspace = true")
        problem = self.problem("roster-adapters depends on access-application")
        self.assertIn("in the direction of the context map", problem)

    def test_the_adapters_of_a_notified_context_may_implement_the_port_of_the_raising_one(self):
        all_crates = structure.crates(self.root)
        crate = next(crate for crate in all_crates if crate.name == "delivery-adapters")
        allowed = structure.allowed_crates(crate, {known.name for known in all_crates})
        self.assertIn("roster-application", allowed)
        self.assertNotIn("planning-application", allowed)

    def test_a_notified_adapter_that_calls_a_use_case_of_the_raising_context_fails(self):
        self.append("server/delivery/adapters/src/member_events.rs", "\npub async fn ask() {\n    let _ = roster_application::member_in(&(), &mut (), todo!()).await;\n}\n")
        problem = self.problem("delivery-adapters", "takes member_in from roster-application")
        self.assertIn("Let the event of Roster carry", problem)

    def test_a_notified_adapter_may_rename_an_event_it_imports(self):
        self.append("server/delivery/adapters/src/member_events.rs", "\nuse roster_application::{MemberEvent as RosterEvent, Refused};\n")
        self.assertEqual(structure.problems_of(self.root), [])

    def test_a_notified_adapter_that_imports_every_name_of_the_raising_context_fails(self):
        self.append("server/delivery/adapters/src/lib.rs", "\nuse roster_application::*;\n")
        self.problem("delivery-adapters", "takes every name from roster-application")

    def test_a_notified_adapter_that_renames_the_crate_of_the_raising_context_fails(self):
        self.append("server/delivery/adapters/src/lib.rs", "\nuse roster_application as roster;\n")
        self.problem("delivery-adapters", "takes every name from roster-application")

    def test_a_notified_adapter_that_takes_the_crate_inside_a_group_fails(self):
        self.append("server/delivery/adapters/src/lib.rs", "\nuse roster_application::{self as roster, Refused};\n")
        self.problem("delivery-adapters", "takes every name from roster-application")

    def test_a_notified_adapter_with_a_glob_inside_a_group_fails(self):
        self.append("server/delivery/adapters/src/lib.rs", "\nuse roster_application::{*};\n")
        self.problem("delivery-adapters", "takes every name from roster-application")

    def test_an_application_crate_with_a_database_library_fails(self):
        self.replace("server/roster/application/Cargo.toml", "roster-domain.workspace = true", "roster-domain.workspace = true\nsqlx.workspace = true")
        problem = self.problem("roster-application depends on the library sqlx")
        self.assertIn("implement it with sqlx in roster-adapters", problem)

    def test_an_application_crate_with_the_test_support_fails(self):
        self.append("server/roster/application/Cargo.toml", '\n[target."cfg(unix)".dev-dependencies]\nsupport-testing.workspace = true\n')
        problem = self.problem("roster-application depends on support-testing")
        self.assertIn("into the adapter crate of a context", problem)

    def test_production_code_with_the_test_support_fails(self):
        self.replace("server/roster/adapters/Cargo.toml", "roster-domain.workspace = true", "roster-domain.workspace = true\nsupport-testing.workspace = true")
        problem = self.problem("roster-adapters depends on support-testing outside its tests")
        self.assertIn("under dev-dependencies", problem)

    def test_a_shared_crate_that_depends_on_a_context_fails(self):
        self.replace("server/support/testing/Cargo.toml", "tokio.workspace = true", "tokio.workspace = true\nplanning-application.workspace = true")
        problem = self.problem("support-testing depends on planning-application")
        self.assertIn("into an adapter crate or into the binary", problem)

    def test_the_tests_of_an_adapter_crate_may_use_the_test_support(self):
        self.append("server/roster/adapters/Cargo.toml", '\n[target."cfg(unix)".dev-dependencies]\nsupport-testing.workspace = true\n')
        self.assertEqual(structure.problems_of(self.root), [])

    def test_a_domain_that_depends_on_the_types_of_use_cases_fails(self):
        self.append("server/roster/domain/Cargo.toml", "\n[dev-dependencies]\nuse-case.workspace = true\n")
        problem = self.problem("roster-domain depends on use-case")
        self.assertIn("into roster-application", problem)

    def test_an_application_crate_may_depend_on_the_types_of_use_cases(self):
        application = next(crate for crate in structure.crates(self.root) if crate.name == "roster-application")
        self.assertIn("use-case", application.dependencies)
        self.assertEqual(structure.check_dependencies(structure.crates(self.root)), [])

    def test_an_adapter_that_names_the_schema_of_another_context_fails(self):
        self.append("server/roster/adapters/src/postgres.rs", '\npub const GATHERINGS: &str = "SELECT id FROM planning.gatherings";\n')
        problem = self.problem("roster-adapters", "planning.gatherings", "Planning")
        self.assertIn("through a port of roster-application", problem)

    def test_an_adapter_that_names_the_schema_of_the_binary_fails(self):
        for table in ("settings", "schema_compatibility"):
            with self.subTest(table):
                self.append("server/roster/adapters/src/postgres.rs", f'\npub const {table.upper()}: &str = "SELECT * FROM configuration.{table}";\n')
                problem = self.problem("roster-adapters", f"configuration.{table}", "of the binary")
                self.assertIn("Let the binary pass the value", problem)

    def test_an_adapter_may_name_the_guide_to_the_configuration(self):
        self.append("server/roster/adapters/src/postgres.rs", '\npub const GUIDE: &str = "see docs/operating/configuration.md";\n')
        self.assertEqual(structure.problems_of(self.root), [])

    def test_a_schema_after_an_escaped_quote_fails(self):
        self.append("server/roster/adapters/src/postgres.rs", '\npub const GATHERINGS: &str = "SELECT \\" planning.gatherings";\n')
        self.problem("roster-adapters", "planning.gatherings")

    def test_the_binary_that_names_a_schema_fails(self):
        self.append("server/src/roster.rs", '\nconst WRITE: &str = "UPDATE roster.members SET active = false";\n')
        problem = self.problem("adunata", "roster.members", "The binary names no schema")
        self.assertIn("Call a use case of Roster instead", problem)

    def test_a_test_module_of_the_binary_may_name_a_schema(self):
        self.append("server/src/roster.rs", '\n#[cfg(test)]\nmod writes {\n    const WRITE: &str = "UPDATE roster.members SET active = false";\n}\n')
        self.assertEqual(structure.problems_of(self.root), [])

    def test_a_crate_outside_the_building_block_view_fails(self):
        self.replace("server/Cargo.toml", '"kernel",', '"kernel", "stray",')
        (self.root / "server/stray/src").mkdir(parents=True)
        (self.root / "server/stray/src/lib.rs").write_text("")
        (self.root / "server/stray/Cargo.toml").write_text('[package]\nname = "stray"\nversion = "0.0.0"\n')
        problem = self.problem("stray", "server/stray")
        self.assertIn("Add the building block with its place", problem)

    def test_a_building_block_without_its_folder_fails(self):
        self.replace("docs/arc42/05-building-block-view.md", "`server/roster/`", "`server/rooster/`")
        problem = self.problem("Roster", "server/rooster")
        self.assertIn("Create the crate there", problem)

    def test_an_adapter_that_issues_the_proof_of_an_organizer_fails(self):
        self.append("server/roster/adapters/src/organizer.rs", "\npub fn forged() -> OrganizerProof {\n    OrganizerProof::issued_by_access()\n}\n")
        problem = self.problem("roster-adapters", "constructs the proof")
        self.assertIn("Take the proof as an argument", problem)

    def test_an_adapter_that_issues_the_proof_of_planning_fails(self):
        self.append("server/planning/adapters/src/organizer.rs", "\npub fn forged() -> OrganizerProof {\n    OrganizerProof::issued_by_access()\n}\n")
        problem = self.problem("planning-adapters", "constructs the proof of an organizer of Planning")
        self.assertIn("the extractor of planning-adapters", problem)

    def test_an_adapter_that_issues_the_proof_of_participation_fails(self):
        self.append("server/participation/adapters/src/organizer.rs", "\npub fn forged() -> OrganizerProof {\n    OrganizerProof::issued_by_access()\n}\n")
        problem = self.problem("participation-adapters", "constructs the proof of an organizer of Participation")
        self.assertIn("the extractor of participation-adapters", problem)

    def test_the_proof_names_its_owner_and_not_the_crate_that_issues_it(self):
        self.append("server/roster/adapters/src/postgres.rs", "\npub fn forged() {\n    planning_application::OrganizerProof::issued_by_access();\n}\n")
        self.problem("roster-adapters", "constructs the proof of an organizer of Planning")

    def test_a_bare_proof_names_every_imported_owner(self):
        self.append("server/roster/adapters/src/postgres.rs", "\nuse roster_application::OrganizerProof;\nuse planning_application::OrganizerProof as Planned;\npub fn forged() {\n    OrganizerProof::issued_by_access();\n}\n")
        self.problem("roster-adapters", "constructs the proof of an organizer of Planning")

    def test_an_adapter_that_admits_a_member_without_an_organizer_fails(self):
        self.append("server/roster/adapters/src/members.rs", "\npub async fn sneak() {\n    let _ = roster_application::admit_member_in(&(), &(), &mut (), todo!()).await;\n}\n")
        problem = self.problem("roster-adapters", "admits a member")
        self.assertIn("Call add_member with the proof", problem)


if __name__ == "__main__":
    unittest.main()
