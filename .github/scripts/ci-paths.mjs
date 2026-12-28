export const pathsWithoutBuild = [
  ".agents/",
  ".claude/",
  ".coderabbit.yaml",
  ".editorconfig",
  ".envrc",
  ".github/",
  ".gitignore",
  ".idea/",
  ".ignore",
  ".worktreeinclude",
  "AGENTS.md",
  "CLAUDE.md",
  "CONTRIBUTING.md",
  "README.md",
  "SECURITY.md",
  "docs/",
  "factory/",
  "openspec/",
  "site/",
];

export const exceptionsWithBuild = [
  ".github/scripts/",
  ".github/workflows/ci.yaml",
  ".github/workflows/publish.yaml",
  "docs/operating/configuration.md",
  "docs/operating/installation.md",
];

export const pathsOfSite = [
  ".github/scripts/ci-paths.mjs",
  ".github/scripts/plan-ci.mjs",
  ".github/workflows/ci.yaml",
  ".github/workflows/site.yaml",
  "client/scripts/check-licenses.mjs",
  "server/deny.toml",
  "site/",
];
