# M0A / M0B — disposable local development Stash

Stash is a compiled Go application. uv manages Python tooling and launches the official native executable as a subprocess. It does not sandbox Stash by itself. Use a fresh project environment and verify every effective path.

## Bootstrap contract
- Python 3.12 via uv, project-local `.venv`, `pyproject.toml`, `uv.lock`, console script `smx-dev`; commit lockfile, not environment. No global pip installs. Use `uv run` for Python tools and invoke pinned Node/npm tooling from them as appropriate.
- Pin Stash v0.32.1 and record platform, release asset URL, hash and version output. Download only official release asset; check published checksum if available, otherwise record locally computed SHA-256 without calling it upstream-verified. Use HTTPS, no source compilation. Support Windows/Linux first according to actual host; report unsupported OS explicitly. Verify FFmpeg/ffprobe and prerequisites; no global changes without approval.
- `.dev/bin`, `config`, `database`, `plugins`, `media`, `generated`, `blobs`, `logs`, `backups`, `run`, and other Stash-specific paths (cache, scraper directories, etc.) explicitly contained under `.dev`. Confirm path resolution for all actual config keys. Set explicit config path and controlled working directory/environment; prevent fallback to home/default Stash or inherited STASH_* environment settings. Verify actual binary help, config docs and startup logs. If first-run setup requires a UI, automate documented steps or report exact manual action; do not invent GraphQL setup calls.
- Bind to 127.0.0.1:9998 only (not 0.0.0.0); fail on occupied port, verify actual listener and health. Never reuse an existing instance. Test GraphQL version and identify owned dev process. Disable external metadata scrapers and external integrations. Synthetic media only. Development instance may use local-only authentication as documented; never expose tokens or bind publicly.
- Own process via PID plus executable/start-time/ownership marker, verify before shutdown. Prefer graceful stop; terminate only confirmed owned process. Reset guarded by canonical path checks, marker, explicit confirmation and stopped process. No symlink escapes. Backups via supported Stash mechanism or consistent stopped-instance copy, not copying a live SQLite file alone.

## CLI to implement (not currently available)
```
uv sync
uv run smx-dev setup [--stash-version 0.32.1]
uv run smx-dev start
uv run smx-dev status
uv run smx-dev stop
uv run smx-dev seed
uv run smx-dev backup
uv run smx-dev reset
uv run smx-dev deploy
uv run smx-dev watch
uv run smx-dev test
```
setup/start/stop/status/seed/backup/reset in M0A; deploy/watch and browser smoke test M0B. test can dispatch relevant suites as available. Make commands idempotent where safe, report clear errors and paths. No arbitrary URL override for mutating CLI, even via env. `dev.example.toml` is SMX tooling config, NOT actual Stash config.

## Fixture library
Generate small deterministic videos using FFmpeg test patterns or solid colors, sine audio, synthetic cut patterns. Aim for 20 small videos eventually, 12 fictional performers, 177 catalog entries (mapping ambiguity must be handled), ~40 sample character tags, ~10 relationship definitions, 8 songs, 12 recordings, ~25 categories, 2 profiles. Counts are targets, not a requirement to create unsupported extended data at M0A. M0A seeds native scenes and basic tags/performers through verified API/scan, future milestones add relevant extended fixtures. No downloaded anime or user media. Idempotent seed stable fixture IDs mapped to native IDs; never silently duplicate records. Ensure no character, one character, unknown, multiple appearances, directional defeat, group fight, multi-song, legacy flat tags, external edit, duplicate name mapping. Use fixtures/scenarios.json as reference.

## M0B build and E2E
Vite/Svelte build outputs standard Stash plugin manifest, JS/CSS/assets. Verify exact manifest fields and loader format (single bundle if needed); no external CDN. Test base-path and auth, mounting/unmounting, back navigation, classic Stash remains usable, no duplicated listeners, CSS isolation, asset reload and plugin disable. Playwright browser install requires approval if sandbox demands. Use local screenshots/logs, never screenshots of production. Future compatibility matrix tests each Stash version in separate dev directory or explicitly reset/snapshot with migration plan; never upgrade the only DB irreversibly.
