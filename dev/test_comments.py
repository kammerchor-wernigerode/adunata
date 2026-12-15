import unittest

import comments

RUST = """/// Counted.
fn a() -> &'static str { "// not a comment" }
let raw = r#"/* not a comment */"#; // counted
#[derive(ToSchema)]
pub struct Shown {
    /// In the OpenAPI document.
    pub field: i64,
}
#[derive(Subcommand)]
enum Command {
    Serve {
        /// In the help text.
        local: bool,
    },
}
"""

TYPESCRIPT = """// @vitest-environment jsdom
const url = 'https://example.org' // counted
/**
 * Counted.
 */
const quote = `// not a comment`
"""

PYTHON = '''"""Counted."""
text = "# not a comment"  # counted
'''

NIX = """{
    # counted
    check = ''
        # shell inside a string
        echo "''${HOME}" '''
    '';
}
"""

SHELL = """jq '
    .a # inside a string
' file # counted
"""


def lines(path, text):
    return [number for number, _ in comments.comments(path, text)]


class Comments(unittest.TestCase):
    def test_rust_skips_strings_and_schema_docs(self):
        self.assertEqual(lines("a.rs", RUST), [1, 3])

    def test_typescript_skips_directives_and_strings(self):
        self.assertEqual(lines("a.ts", TYPESCRIPT), [2, 3, 4, 5])

    def test_python_counts_docstrings_and_comments(self):
        self.assertEqual(lines("a.py", PYTHON), [1, 2])

    def test_nix_skips_indented_strings(self):
        self.assertEqual(lines("a.nix", NIX), [2])

    def test_rust_skips_raw_byte_strings(self):
        self.assertEqual(lines("a.rs", 'let a = br"\\"; // counted\nlet b = 1;\n'), [1])

    def test_typescript_quote_in_regex_ends_at_line(self):
        self.assertEqual(lines("a.ts", "const r = /'/g\nconst x = 1 // counted\n"), [2])

    def test_shell_quotes_span_lines(self):
        self.assertEqual(lines("a.sh", SHELL), [3])

    def test_generated_code_does_not_count(self):
        self.assertEqual(lines("client/src/routeTree.gen.ts", "// counted elsewhere\n"), [])


if __name__ == "__main__":
    unittest.main()
