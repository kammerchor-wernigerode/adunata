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

RUST_ATTRIBUTES = """#[derive(ToSchema)]
/// Described above its derive.
#[expect(
    clippy::struct_excessive_bools,
)]
pub struct Shown;
/// Parser details.
struct Plain;
/* outer /* inner */
    outer continues */
"""

SCRIPT = """cat <<'EOF'
# data
EOF
printf '%s' \\" # counted
cat <<< "$x" # counted
echo $((1<<2)) # counted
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

    def test_rust_reads_attributes_around_docs_and_nesting(self):
        self.assertEqual(lines("a.rs", RUST_ATTRIBUTES), [7, 9, 10])

    def test_typescript_regex_literals_hide_no_comment(self):
        self.assertEqual(lines("a.ts", "const a = /[\"'`]/ // counted\nconst b = s.replace(/^\\/*/, '')\nreturn /x/ // counted\n"), [1, 3])

    def test_unterminated_block_ends_at_last_line(self):
        self.assertEqual(lines("a.ts", "/* open\n"), [1])

    def test_shell_skips_heredocs_and_escaped_quotes(self):
        self.assertEqual(lines("a.sh", SCRIPT), [4, 5, 6])

    def test_nix_comment_needs_no_space(self):
        self.assertEqual(lines("a.nix", "let x = 1;# counted\nin x\n"), [1])

    def test_trailing_directives_do_not_count(self):
        self.assertEqual(lines("a.py", "import os  # noqa: F401\n"), [])
        self.assertEqual(lines("a.ts", "f() // oxlint-disable-line no-console\n/* eslint-disable */\n"), [])

    def test_division_and_jsx_are_no_regex(self):
        self.assertEqual(lines("a.tsx", "const a = <Foo bar={x} /> // counted\nconst b = i++ / 2 // counted\n</div> // counted\n"), [1, 2, 3])

    def test_shell_shift_is_no_heredoc(self):
        self.assertEqual(lines("a.sh", "x=$((a<<b))\n# counted\n"), [2])

    def test_rust_array_is_no_attribute(self):
        self.assertEqual(lines("a.rs", "#[derive(ToSchema)]\nstruct A;\nconst X: &[u8] = &[\n    1, 2]\n/// counted\npub struct B;\n"), [5])

    def test_directive_exempts_only_its_line(self):
        self.assertEqual(lines("a.ts", "/* eslint-disable no-console\n   counted */\n"), [2])

    def test_nix_interpolation_keeps_string(self):
        self.assertEqual(lines("a.nix", 'url = "${concat [ "a" ]}#fragment";\n'), [])

    def test_more_heredoc_forms(self):
        self.assertEqual(lines("a.sh", "cat <<\\EOF\n# data\nEOF\ncat <<EOF\n  EOF\n# data\nEOF\n(( a )); cat <<-EOF\n\t# data\n\tEOF\ncat <<'END-OF'\n# data\nEND-OF\n# counted\n"), [14])

    def test_bracket_in_attribute_string(self):
        self.assertEqual(lines("a.rs", '/// In the OpenAPI document.\n#[derive(ToSchema)]\n#[schema(example = "[")]\npub struct A;\n'), [])

    def test_generated_code_does_not_count(self):
        self.assertEqual(lines("client/src/routeTree.gen.ts", "// counted elsewhere\n"), [])


if __name__ == "__main__":
    unittest.main()
