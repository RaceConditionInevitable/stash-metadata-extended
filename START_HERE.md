# Start here — Codex prompts

## First task: M0A only

> Read AGENTS.md, README.md, ROADMAP.md and docs/dev-environment.md. Inspect the repository and my local OS, uv, Python, Node/npm, FFmpeg and available ports without accessing private files or remote services. Run the supplied offline handover validator. Implement M0A only: create a Python 3.12 uv project with a locked isolated environment and the smx-dev CLI; obtain the official Stash v0.32.1 binary for this OS/architecture, configure and launch a dedicated localhost development instance with every data path isolated under .dev, and create deterministic synthetic media fixtures. Verify the actual supported CLI/config options from pinned upstream docs/binary help before using them. Implement ownership, path containment, reset and process safeguards; verify restart persistence and that the real Stash instance is never touched. Create tests and developer setup instructions. Request approval for necessary downloads and process execution if required. Do not implement the Svelte plugin or connect to production yet. Record actual test results and blockers in docs/progress.md, give exact commands and stop at M0A acceptance. If a capability cannot be verified, report that rather than guessing.

## Next: M0B (after reviewing M0A)

> Read AGENTS.md, ROADMAP.md, docs/progress.md, ARCHITECTURE.md and docs/ui.md. Implement M0B only, using Svelte 5 + strict TypeScript + Vite and the isolated dev Stash. Prove a minimal plugin can be deployed, loaded, navigated, and exited back to classic Stash. Add Vitest and Playwright smoke tests. Do not implement the metadata engine, schema writes or production deployment. Record verified asset/mount/reload behavior and stop.

## Subsequent sessions

> Read AGENTS.md and docs/progress.md. Implement only milestone M<n> in ROADMAP.md, consulting the referenced specifications and fixtures. Verify its acceptance criteria with unit and isolated integration tests, record results and open decisions, and stop. Do not modify the real Stash instance or the separate AMV Analyzer repository.

M1 is an explicit feasibility gate: do not proceed to persistence implementation until capabilities and limitations have been demonstrated. Commit each accepted milestone locally before the next.
