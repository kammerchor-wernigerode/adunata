import hashlib
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import next_schema


END_OF_SUPPORT = "UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 2);\n"


class NextSchema(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.root = Path(self.directory.name)
        self.write("server/migrations/0001_create_members.sql", "CREATE TABLE members (id BIGINT);\n")
        self.write("server/migrations/0002_add_name.sql", "SELECT 'expand';\n")
        self.version("2.2.0")

    def tearDown(self):
        self.directory.cleanup()

    def write(self, path, text):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8")

    def version(self, version):
        self.write("server/Cargo.toml", f'[package]\nname = "adunata"\nversion = "{version}"\n')

    def wait(self, name, text=END_OF_SUPPORT):
        self.write(f"server/migrations/waiting/{name}", text)

    def test_a_migration_waits_until_the_minor_release_that_it_names(self):
        self.wait("2_3_drop_old_name.sql")
        for version, reached in {
            "2.2.0": False,
            "2.2.9": False,
            "2.1.0": False,
            "2.3.0-rc.1": True,
            "2.10.0": True,
            "3.0.0": True,
        }.items():
            with self.subTest(version=version):
                self.version(version)
                self.assertEqual(len(next_schema.problems_of(self.root)), int(reached))

    def test_the_message_names_the_move_and_the_rename(self):
        self.wait("2_3_drop_old_name.sql")
        self.wait("2_3_drop_other_name.sql")
        self.version("3.0.0")
        first, second = next_schema.problems_of(self.root)
        self.assertIn("server/migrations/0003_drop_old_name.sql", first)
        self.assertIn("3_1_drop_old_name.sql", first)
        self.assertIn("server/migrations/0004_drop_other_name.sql", second)

    def test_a_file_without_a_release_fails(self):
        for name in ("drop_old_name.sql", "2_drop_old_name.sql", "2_3_drop_old_name.txt", "2_3.sql"):
            with self.subTest(name=name):
                self.wait(name)
                problems = next_schema.problems_of(self.root)
                self.assertEqual(len(problems), 1, problems)
                self.assertIn(f"{name} names no release", problems[0])
                (self.root / "server/migrations/waiting" / name).unlink()

    def test_a_release_that_is_too_far_away_fails(self):
        for name, is_too_far in {
            "2_4_x.sql": False,
            "3_0_x.sql": False,
            "3_1_x.sql": False,
            "2_30_x.sql": True,
            "3_2_x.sql": True,
            "4_0_x.sql": True,
        }.items():
            with self.subTest(name=name):
                self.wait(name)
                self.assertEqual(len(next_schema.problems_of(self.root)), int(is_too_far))
                (self.root / "server/migrations/waiting" / name).unlink()

    def test_a_waiting_migration_that_keeps_the_support_of_every_release_fails(self):
        self.wait("2_3_drop_old_name.sql", "SELECT 1;\n")
        (problem,) = next_schema.problems_of(self.root)
        self.assertIn("does not end the support", problem)

    def test_a_waiting_migration_that_names_no_existing_migration_fails(self):
        self.wait("2_3_drop_old_name.sql", END_OF_SUPPORT.replace("2)", "290)"))
        (problem,) = next_schema.problems_of(self.root)
        self.assertIn("290", problem)

    def test_a_number_inside_a_comment_or_a_second_unknown_number_fails(self):
        for text, expected in (
            (f"-- {END_OF_SUPPORT}SELECT 1;\n", "does not end the support"),
            (f"/* {END_OF_SUPPORT} */ SELECT 1;\n", "does not end the support"),
            (END_OF_SUPPORT + END_OF_SUPPORT.replace("2)", "290)"), "290"),
        ):
            with self.subTest(text=text):
                self.wait("2_3_drop_old_name.sql", text)
                (problem,) = next_schema.problems_of(self.root)
                self.assertIn(expected, problem)

    def test_two_migrations_with_the_same_number_fail(self):
        self.write("server/migrations/0002_add_other_name.sql", "SELECT 1;\n")
        (problem,) = next_schema.problems_of(self.root)
        self.assertIn("0002_add_name.sql", problem)
        self.assertIn("0002_add_other_name.sql", problem)

    def test_a_numbered_migration_that_the_schema_would_lack_fails(self):
        for name in ("0003_drop-old.sql", "0003_drop.old.sql"):
            with self.subTest(name=name):
                self.write(f"server/migrations/{name}", "SELECT 1;\n")
                (problem,) = next_schema.problems_of(self.root)
                self.assertIn(name, problem)
                (self.root / "server/migrations" / name).unlink()

    def test_waiting_migrations_follow_the_numbered_ones_in_the_order_of_their_releases(self):
        self.wait("2_10_last.sql")
        self.wait("2_3_first.sql")
        schema = next_schema.next_schema(self.root)
        entries = [f"VALUES ({number}, '{name}'" for number, name in enumerate(("create members", "add name", "first", "last"), 1)]
        positions = [schema.index(entry) for entry in entries]
        self.assertEqual(positions, sorted(positions))

    def test_a_previous_release_leaves_out_what_waits_for_later_releases(self):
        self.wait("2_3_first.sql")
        self.wait("2_4_second.sql")
        self.wait("3_0_third.sql")
        schema = next_schema.next_schema(self.root, previous="v2.2.0")
        self.assertIn("'first'", schema)
        self.assertNotIn("'second'", schema)
        self.assertNotIn("'third'", schema)

    def test_the_end_of_support_names_the_newest_numbered_migration(self):
        self.wait("2_3_first.sql")
        schema = next_schema.next_schema(self.root, end_support=True)
        self.assertIn("SET oldest_version = GREATEST(oldest_version, 2);\n\n;\nINSERT INTO _sqlx_migrations (version, description, success, checksum, execution_time) VALUES (4,", schema)
        self.assertIn("VALUES (4, 'end support'", schema)

    def test_the_history_holds_the_checksum_of_each_file(self):
        checksum = hashlib.sha384((self.root / "server/migrations/0001_create_members.sql").read_bytes()).hexdigest()
        self.assertIn(f"'\\x{checksum}'", next_schema.next_schema(self.root))


if __name__ == "__main__":
    unittest.main()
