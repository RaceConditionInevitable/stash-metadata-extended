# SMX — Stash Metadata Extended

Development handover, revision 1 · 17 December 2026

A standalone, lightweight AMV metadata and browsing frontend delivered as a standard Stash plugin. Stash remains the media server and source of native scenes, performers and tags. SMX extends it with typed contextual assignments, unidentified characters, multiple appearances, a layered visual category browser, configurable guided questionnaires, same-entity search, relationships with inverse presentation and a reusable soundtrack catalog.

M0A includes the Windows x64 development CLI. See [setup and verification](docs/dev-environment.md#running-m0a-on-windows-x64). M0B adds the [SMX navigation shell](docs/dev-environment.md#running-m0b). The SMX preview keeps all ten sections inside the plugin. Classic Stash is a separate exit. The user already has Codex CLI and is developing the independent AMV Analyzer in a separate repository.

## Start

1. Extract this archive into a new directory, e.g. `stash-metadata-extended`. Do not extract into AMV Analyzer or a live Stash plugins directory.
2. In that directory: `git init`, `git add .`, `git commit -m "Initial SMX handover"`.
3. Optional offline check: `python scripts/validate_handover.py` (stdlib only; Python 3.10+).
4. Follow the Windows setup instructions in `docs/dev-environment.md` before running the browser tests.
5. Review and commit each completed milestone; do not jump ahead.

The initial dev target is Stash **v0.32.1**, loopback `127.0.0.1:9998`, Python 3.12 with uv, Svelte 5 + strict TypeScript + Vite. Stash is an official native Go binary launched by the uv-managed tooling, not a Python package. Node and Vite are development dependencies only. No Docker or separate always-running production service is planned.

## Reading order

- `AGENTS.md` — persistent instructions, non-negotiable safety and architecture.
- `START_HERE.md` — first and subsequent Codex prompts.
- `ROADMAP.md` — sequential milestones and acceptance gates.
- `ARCHITECTURE.md` — system boundaries and module layout.
- `docs/dev-environment.md` — isolated Stash and uv CLI contract.
- `docs/data-model.md`, `docs/categories.md`, `docs/synchronization.md` — core semantics.
- `docs/rules-and-questionnaires.md`, `docs/search.md`, `docs/soundtrack.md`, `docs/ui.md` — user-facing contracts.
- `docs/persistence.md`, `docs/migration-and-analyzer.md` — compatibility, storage feasibility and integrations.
- `docs/acceptance.md`, `docs/decisions.md`, `docs/references.md` — test plan, settled choices, remaining decisions, upstream links.
- `catalog/` — byte-preserved CSV, descriptions and 177 SVGs; proposed SMX seed taxonomy and definition mapping.
- `fixtures/` — deterministic synthetic examples and expected outcomes; not production imports.
- `dev.example.toml` — illustrative settings only.

No production credentials or personal media are included. Never point development scripts at the real server. See docs/progress.md for verified commands and limitations.
