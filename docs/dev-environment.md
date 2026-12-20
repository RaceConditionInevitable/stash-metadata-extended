# M0A / M0B — disposable local development Stash

Stash is a compiled Go application. uv manages Python tooling and launches the official native executable as a subprocess. It does not sandbox Stash by itself. Use a fresh project environment and verify every effective path.

## Bootstrap contract
- Python 3.12 via uv, project-local `.venv`, `pyproject.toml`, `uv.lock`, console script `smx-dev`; commit lockfile, not environment. No global pip installs. Use `uv run` for Python tools and invoke pinned Node/npm tooling from them as appropriate.
- Pin Stash v0.32.1 and record platform, release asset URL, hash and version output. Download only official release asset; check published checksum if available, otherwise record locally computed SHA-256 without calling it upstream-verified. Use HTTPS, no source compilation. Support Windows/Linux first according to actual host; report unsupported OS explicitly. Verify FFmpeg/ffprobe and prerequisites; no global changes without approval.
- `.dev/bin`, `config`, `database`, `plugins`, `media`, `generated`, `blobs`, `logs`, `backups`, `run`, and other Stash-specific paths (cache, scraper directories, etc.) explicitly contained under `.dev`. Confirm path resolution for all actual config keys. Set explicit config path and controlled working directory/environment; prevent fallback to home/default Stash or inherited STASH_* environment settings. Verify actual binary help, config docs and startup logs. If first-run setup requires a UI, automate documented steps or report exact manual action; do not invent GraphQL setup calls.
- Bind to 127.0.0.1:9998 only (not 0.0.0.0); fail on occupied port, verify actual listener and health. Never reuse an existing instance. Test GraphQL version and identify owned dev process. Disable external metadata scrapers and external integrations. Synthetic media only. Development instance may use local-only authentication as documented; never expose tokens or bind publicly.
- Own process via PID plus executable/start-time/ownership marker, verify before shutdown. Prefer graceful stop; terminate only confirmed owned process. Reset guarded by canonical path checks, marker, explicit confirmation and stopped process. No symlink escapes. Backups via supported Stash mechanism or consistent stopped-instance copy, not copying a live SQLite file alone.

## CLI contract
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
setup/start/stop/status/seed/backup/reset in M0A; deploy/watch and browser smoke test M0B. test runs the three Playwright configurations from a stopped instance. Make commands idempotent where safe, report clear errors and paths. No arbitrary URL override for mutating CLI, even via env. `dev.example.toml` is SMX tooling config, NOT actual Stash config.

## Fixture library
Generate small deterministic videos using FFmpeg test patterns or solid colors, sine audio, synthetic cut patterns. Aim for 20 small videos eventually, 12 fictional performers, 177 catalog entries (mapping ambiguity must be handled), ~40 sample character tags, ~10 relationship definitions, 8 songs, 12 recordings, ~25 categories, 2 profiles. Counts are targets, not a requirement to create unsupported extended data at M0A. M0A seeds native scenes and basic tags/performers through verified API/scan, future milestones add relevant extended fixtures. No downloaded anime or user media. Idempotent seed stable fixture IDs mapped to native IDs; never silently duplicate records. Ensure no character, one character, unknown, multiple appearances, directional defeat, group fight, multi-song, legacy flat tags, external edit, duplicate name mapping. Use fixtures/scenarios.json as reference.

## M0B build and E2E
Vite/Svelte build outputs standard Stash plugin manifest, JS/CSS/assets. Verify exact manifest fields and loader format (single bundle if needed); no external CDN. Test base-path and auth, mounting/unmounting, back navigation, classic Stash remains usable, no duplicated listeners, CSS isolation, asset reload and plugin disable. Playwright browser install requires approval if sandbox demands. Use local screenshots/logs, never screenshots of production. Future compatibility matrix tests each Stash version in separate dev directory or explicitly reset/snapshot with migration plan; never upgrade the only DB irreversibly.
## Linux x64

Use a fresh Linux checkout on a trusted local filesystem with execution enabled. Keep the Windows and Linux environments separate. Install uv, Node.js 24 with npm, FFmpeg and ffprobe on PATH. The CLI uses Python 3.12 and verifies the official [Stash v0.32.1 Linux x64 binary](https://github.com/stashapp/stash/releases/download/v0.32.1/stash-linux) against the release SHA-256 pinned in `smx_dev.py`. Keep port 9998 free. Run from the repository root.

```bash
uv --no-cache sync --locked
uv --no-cache run --locked smx-dev setup
npm ci --ignore-scripts --no-audit --no-fund --cache .dev/tmp/npm
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
node_modules/.bin/playwright install chromium --only-shell
uv --no-cache run --locked smx-dev deploy
uv --no-cache run --locked smx-dev start
uv --no-cache run --locked smx-dev status
uv --no-cache run --locked smx-dev seed
```

Open [SMX Categories](http://127.0.0.1:9998/plugin/smx/assets/index.html#categories). Stop with `uv --no-cache run --locked smx-dev stop` before testing or taking a backup. Use the same CLI and probe commands as on Windows, substituting `npm` for `npm.cmd`. Repeat the export in new shells before browser tests. Linux uses Playwright Chromium. On CachyOS Playwright downloads its Ubuntu fallback build. The CLI requires access to local socket and process information for ownership checks.

## Running M0A on Windows x64

Use a normal Windows account with a loaded profile, uv, CPython 3.12 and standalone FFmpeg and ffprobe executables on PATH. Use a trusted checkout on a local disk without junctions. Keep .dev private and under exclusive control. Do not copy personal files, plugins or scraper code there. Run from the repository root in PowerShell.

```powershell
uv --no-cache sync --locked
uv --no-cache run --locked smx-dev setup --stash-version 0.32.1
uv --no-cache run --locked python -m unittest -v
uv --no-cache run --locked smx-dev start
uv --no-cache run --locked smx-dev status
uv --no-cache run --locked smx-dev seed
uv --no-cache run --locked smx-dev seed
uv --no-cache run --locked smx-dev stop
uv --no-cache run --locked smx-dev backup
uv --no-cache run --locked smx-dev start
uv --no-cache run --locked smx-dev seed
uv --no-cache run --locked smx-dev stop
```

Setup fetches the pinned Windows executable if absent, verifies its release digest and copies the two local media tools. Compare the printed mapping hashes across runs. While running, the unauthenticated UI is at http://127.0.0.1:9998/ and is accessible to other local users. Only use this on a trusted machine. The CLI ignores dev.example.toml and inherited Stash settings. It regenerates the config from an allowlist on start, preserving local signing secrets. Use the CLI exclusively. Do not edit the config, run competing clients or manipulate files during operations.

The test clips are three-second synthetic color cuts with sine tones. Scene filenames are stable keys. The mapping at .dev/database/fixtures.json includes IDs and media digests. Native associations illustrate solo, variants, defeat, group and legacy cases. Other clips reserve scenarios for later work. No extended semantics, catalog import or automatic unknown performer creation. The CLI refuses ambiguous records and limits reads to 50 per entity type.

Backups include the stopped database directory with WAL and sidecars, config including secrets, mapping, media and other data directories. Keep snapshots local. They exclude tools, runtime locks and earlier backups. Reset erases those data directories and keeps tools and snapshots. Restore replaces the same directories. Choose one command while stopped and substitute the ID printed by backup.

```powershell
uv --no-cache run --locked smx-dev reset --confirm RESET-SMX
uv --no-cache run --locked smx-dev reset --confirm RESET-SMX --restore YOUR_SNAPSHOT_ID
```

After restore run start, seed and stop and compare the mapping hash. If a port, owner or PID check fails, leave other processes alone. Inspect only .dev/logs/start.log and .dev/run/process.json locally. Never bypass verification or reset an uncertain instance. A stale PID needs manual review. Windows termination can leave SQLite recovery files. Preserve all of them.

For static checks run after setup with Stash stopped.

```powershell
uv --no-cache run --locked python scripts/validate_handover.py
uv --no-cache run --locked ruff check --no-cache smx_dev.py test_smx_dev.py
uv --no-cache run --locked mypy --cache-dir .dev/tmp/check smx_dev.py test_smx_dev.py
```

## Running M0B

Use the M0A Windows setup first. Install Node with npm and Microsoft Edge. The tested versions of Node and npm were 24.18.0 and 12.1.0. Use a fresh checkout for npm ci because npm replaces an existing node_modules. The Python CLI uses npm.cmd on PATH. The Vite and Playwright binaries come from the locked project dependencies.

Run from the root with dev Stash stopped.

```powershell
uv --no-cache sync --locked
uv --no-cache run --locked smx-dev setup
npm.cmd ci --ignore-scripts --no-audit --no-fund --cache .dev/tmp/npm
npm.cmd run check
npm.cmd test
uv --no-cache run --locked smx-dev deploy
uv --no-cache run --locked smx-dev test
uv --no-cache run --locked smx-dev start
```

Open [classic Stash](http://127.0.0.1:9998/), close the native release dialog if present and choose **SMX** next to the brand. The [direct entry](http://127.0.0.1:9998/plugin/smx/assets/index.html) also works. Dashboard is the default. The persistent navigation uses fragments such as #scenes and #unknown-characters. The nine future sections show placeholders. Refreshing or bookmarking a section retains the route. Choose Classic Stash to exit. The separate HTML document isolates styles and provides a fallback link even if mounting fails. The navbar selector and script path are version-specific. The plugin has no API client or metadata writes.

For local edits, run the following in a second terminal while dev Stash is running.

```powershell
uv --no-cache run --locked smx-dev watch
```

Watch checks source timestamps once a second and runs the same build and deployment after changes. Refresh the browser after the deployment message. Restart Stash for manifest changes. Stop with the following command between builds. Watch exits when that instance exits.

```powershell
uv --no-cache run --locked smx-dev stop
```

Deploy builds into .dev/run/build and swaps the verified output into .dev/plugins/smx. The file inventory lives in .dev/config/smx-files.json. Unknown plugins, changed files, links and scrapers fail closed. Only the local CLI deploys files. A reset or restoration of a pre-M0B snapshot requires another deploy.

The test command owns each temporary Stash process, runs Edge headlessly with disposable profiles and restores the original config. It tests enabled, disabled and password-protected startup. The generated password goes to the test process via its environment. Traces, screenshots and video are off. The subpath test strips a simulated /lab/ prefix in Playwright. No reverse proxy is required or tested. Stash serves the built plugin alone after development tools exit.

## Running M1

Use the M0A and M0B prerequisites and a normal Windows account. The probes run TypeScript directly with Node 24, use the project Python interpreter and require Edge. Follow the locked npm install in the M0B section after pulling package-lock.json changes. Use a fresh checkout for npm ci. With the SMX development instance stopped and the M0B shell deployed, run the following from the repository root.

```powershell
uv --no-cache run --locked smx-dev status
npm.cmd run check
npm.cmd test
uv --no-cache run --locked python -m m1_probe
```

The runner takes the dev lock, checks the plugin inventory and creates a fresh marked directory under .dev/run. It copies the pinned binaries and shell, adds a test-only raw helper to that copy, starts Stash on 127.0.0.1:9998 and checks the live schema before seeding. The Node process sends typed operations over pipes to Python, which verifies that the connected socket belongs to the dev process. The browser test requires a fresh password, lab marker, exact archive location, pinned build and matching database path before the native import. All overwrite and stale-write probes run only on synthetic data in the new lab.

Expected negative checks include HTTP 200 GraphQL errors for map-valued custom fields and invalid helper inputs, plus an unauthenticated HTTP 401. The command should exit successfully after restart, stopped snapshot restoration, authenticated image and ZIP checks, and removal of the temporary lab. It leaves the original development instance stopped. Do not copy the M1 helper into the deployed plugin.

Schema verification runs tests/m1/schema.mjs with the owned server's introspection result on stdin. The optional generate argument is for deliberate regeneration after reviewing schema and document changes. The test runner never refreshes the pinned output automatically. See [the capability matrix](persistence.md#m1-results-on-windows-x64-17-december-2026).

## M3A component gallery

With the guarded M0B environment set up and stopped, install the development build locally and start the disposable server.

```powershell
uv --no-cache run --locked smx-dev playground
uv --no-cache run --locked smx-dev start
```

Open [Component gallery](http://127.0.0.1:9998/plugin/smx/assets/index.html#dev/components). The gallery uses in-memory examples. Save example updates only the current preview. Reload to reset. The preview selector switches the example area between light and dark. Narrow preview constrains that area independently of the browser width.

Stop the server and restore the usual shell with the following commands.

```powershell
uv --no-cache run --locked smx-dev stop
uv --no-cache run --locked smx-dev deploy
```

Regular deploy and watch use the release build. The playground command uses npm.cmd run build:playground and .dev/run/playground. Regular builds use .dev/run/build. Only use the guarded CLI for local installation.

The existing `uv --no-cache run --locked smx-dev test` command now builds and installs the playground, checks bundle markers, tests it in Edge, then rebuilds and installs the release shell and checks marker exclusion before the enabled, disabled and authenticated regressions. It requires the initial local deploy. Run Python safeguard tests separately while Edge and Stash are stopped.

### Graphite review

The playground starts with 36 synthetic scenes. Use the fixture selector in the header to change compositions. The ten real navigation links still address the existing shell. Use Components for the original form, feedback, token samples and history examples. Use the header colour selector for whole-shell light preview on desktop. Widths, query controls, notes and staged changes belong to the current gallery session. Desktop rail expansion is the only preference stored across reloads.

Run `uv --no-cache run --locked smx-dev test` with the guarded Stash stopped to refresh the named PNGs in `.dev/run/m3a-review/`. The folder is ignored by Git. It contains only viewport captures of the development fixtures made before the release and authentication runs. Open a PNG at its natural resolution for visual review. The filename prefix gives viewport width in CSS pixels. Heights are 1080 at 1920, 900 at 1440 and 812 at 375. The local index.html groups the current review set. The test refreshes the same PNG names. Copy evidence you want to retain before resetting the disposable environment.

## M4 browser and storage checks

With the isolated server stopped, run `uv --no-cache run --locked smx-dev test` to build and check both plugin variants. Then run `uv --no-cache run --locked python -m m4_probe` separately. The probe copies the checked release into a temporary marked lab under `.dev/run`, validates the pinned schema and database path, and exercises synthetic writes, restart and backup restore. Review the PNGs in `.dev/run/m4-review`. The usual shell suite skips the write journeys outside this lab.

The local deploy command binds the plugin helper to the repository virtual environment. The helper uses a separate `config/smx-taxonomy.sqlite` in the verified dev layout. Keep this registry and native tag fields together in stopped backups. The registry document including any pending batch is limited to 2,000,000 UTF-8 bytes. If a batch stops, reload and inspect the pending changes. Resuming verifies completed writes and checks remaining tags for conflicts. Closing the operation keeps completed tag updates and drops the remaining plan. Neither action runs automatically.

### Artwork and catalog mappings

Choose a local file or expand Built-in icons while adding or editing a category or tag. SMX accepts PNG, JPEG, WebP and GIF up to 10 MiB, plus simple static SVG up to 1 MiB. The browser decodes and scales artwork to a still PNG of up to 1024 px per side. Larger encoded images scale down further. Imported SVG supports basic shapes and presentation attributes. Scripts, linked assets, stylesheets and unsupported elements are rejected.

Only explicit save sends the image. Keep the helper SQLite file and Stash blobs with the stopped data backup. The helper stores immutable PNGs separately from the registry document. Unused images remain until explicit cleanup. When a tag image changes, SMX submits it through tagUpdate and verifies the native bytes. On Windows, Stash v0.32.1 can lock a recently saved blob. If replacement fails, check the tag and pending changes. After restarting the isolated instance, review and resume the operation. Do not recreate the tag.

Open **All Tags → Catalog mappings** to filter by icon name or original path. Search any row by tag name or ID, choose a result, and review the changes. Clear an earlier choice to move it. Paths with identical display names remain distinct. These mappings leave the native image unchanged.

## M4A scene browser and playback

With the development instance running and seeded, open [Scenes](http://127.0.0.1:9998/plugin/smx/assets/index.html#scenes). Under **Filters**, choose **SMX Action** and **SMX Ada**, then apply. Four seeded scenes match. Click a card or press Enter to open details with the native player and file selector. Enable **Inspect on click** beside **Inspector** to open the metadata panel instead. From there, choose **Open details** to play the scene. Use **Return to results** or Back to restore the page and focused card.

The usual seed may lack generated covers. SMX never starts a generation job. The player uses browser-supported direct streams and the current same-origin session. The pinned server streams the primary file only. Selecting a secondary file shows its metadata and removes the player. Changing the primary file in Stash would modify the library and is outside this read-only workflow.

With the release deployed and the instance stopped, run the signed-in journey using the same browser environment as the other checks.

```bash
uv --no-cache run --locked python -m m4a_probe
```

The runner verifies the schema, seeds a new temporary lab and merges two synthetic scenes there. It generates native covers, checks stream bytes, restarts with a temporary password and runs the browser tests. The lab is removed after the run. Review the synthetic screenshots in `.dev/run/m4a-review/` and the initial request counts, transfer sizes and timings in the terminal.

## M5 scene editing and local characters

Open a scene and select the primary file. **Edit scene** starts one draft across **Overview** and **Characters**. Use only one editing tab per scene. Edit the native fields, then switch panels without reloading the player. **Add unknown** creates a local character with one default appearance. **Add from performer** creates a distinct local identity linked to an existing performer. **Identify** links an existing character without replacing its appearances. Use **Add appearance** for another variant of that same person.

In **Edit scene → Overview**, type in **Scene tags** and click a match or use the arrow keys and Enter. Escape closes the dropdown. Only existing tags with an explicit signature that accepts the scene alone without a required interval are eligible. Set up scopes in **All Tags**. A catalog mapping is optional. Native IDs distinguish tags with identical names. Tags added here can be removed with × and restored with Undo before save. Existing legacy links and tags with other owners stay protected. If Classic Stash removed a direct link, accept its removal explicitly or choose the eligible tag again to restore it.

Use **Add URL** for each HTTP or HTTPS address. Edit the existing rows or remove them to clear the URLs. Review tag and URL edits together with other scene changes. The player summary shows the saved tags until the save is verified.

Intervals use seconds on the primary file. Start is inclusive and end is exclusive. Ranges for one appearance cannot overlap. Pause on a frame and choose **Capture frame** under the intended character or appearance. Check the draft image before saving. **Add timestamp** records the current position or a typed value. If storage fails, choose **Keep timestamp only** to keep the position without the image.

**Review changes** shows the proposed edits and the native links that will be kept or added. **Back to editing** retains the draft. **Cancel edits** asks before discarding it. **Save changes** checks the current state again and verifies the result. If another client edited the scene, compare changes before reloading. An unresolved save may have reached Stash. Never blindly repeat it. Unsupported scene documents block editing. Resolve missing performer links before saving. A removal with assignment or review dependencies is blocked. Removing a local character keeps existing native associations.

**Overview** shows a portrait card for each native scene performer. Use **Add as character** on a performer without a local character to stage one with a default appearance. No character is created automatically. For a character whose scene link was removed in Classic Stash, **Re-link performer** checks the original performer ID. If the performer record was deleted, use **Choose replacement** to preserve the local identity or **Remove character** to review removing it and its appearances. Dependencies can block removal. All fixes require review and save.

For the M5 checks, use the same local setup and browser environment as M4A. Stop the development instance and deploy the release. Run `uv --no-cache run --locked python -m m5_probe`. It creates a separate marked lab, including an explicit synthetic tag mapping and a test performer image. It exercises writes, image failures, restart, concurrent edits, a deleted fixture performer and stopped backup restoration. Review the synthetic screenshots in `.dev/run/m5-review/`. No edits to the usual development library are needed.

## M5A character galleries

Open [Characters](http://127.0.0.1:9998/plugin/smx/assets/index.html#characters) or [Unknown Characters](http://127.0.0.1:9998/plugin/smx/assets/index.html#unknown-characters). Both galleries can show characters or individual appearances. Search by label, variant, scene title, scene number with a leading # or linked performer name. The identity filter distinguishes unknown characters from identified characters with missing performer links. Select **Multiple appearances** to find characters with variants. Grid size, list view, sort, search, filters and page are kept in the current browser history entry.

Activate a card to open its details. Use the card's selection control for an inspector preview. Follow **Source scene** to see the selected character in context. From the scene, **Open character details** returns to the selected identity. **Return to results** goes back to the originating gallery. If you linked a performer, the character drops out of Unknown Characters and remains in Characters. Two characters can share a performer and still have separate notes, references and variants.

On an unknown character or appearance, choose **Identify**, pick an existing performer, review the change and explicitly save. This identifies the owning character across all its appearances in that scene. Keep a single editing tab open per scene. Repair missing native associations in the source scene.

Each gallery visit reads scene metadata sequentially in pages of 40 to derive local results. The total work grows with the library. Filtering and paging within the loaded results use the in-memory collection. Counts exclude invalid or mismatched documents, which are listed separately. Reload to see edits from other clients. Reads across pages have no transactional snapshot.

For the M5A checks use the M5 setup with the guarded development instance stopped and the release deployed. Run `uv --no-cache run --locked python -m m5a_probe`. It reuses the M5 creation test in a disposable lab, creates colliding local IDs across two scenes and rasterizes the supplied fictional portraits only for that lab. Review the browser captures in `.dev/run/m5a-review/`. The release contains no reference artwork.

## M6 contextual assignments

In **All Tags**, configure a signature on a synthetic tag. Every tag with a saved signature is available in **Relationships**. Catalog mappings are for music and soundtrack metadata and are optional for these tags.

1. Open a scene with two local characters. Choose **Edit scene → Relationships** and select a tag and signature. Add one assignment per fact. For a single wearer, choose an appearance. To record a second wearer, add another assignment.
2. For a role that accepts several characters, check each participant in the same assignment. The count shows the limit. Uncheck a name to free a place. Roles allowing duplicates have an **Add** button for each participant. Use **Move up** to reorder an ordered group. A perspective link from character or appearance details opens the same scene assignment.
3. Leave timing unknown when the time is uncertain. Use **Add range** for disjoint intervals in seconds on the primary file. Separate occurrences of a repeatable event have separate IDs, even with identical roles.
4. Choose **Review changes** and check the before and after values and native owners. If the last local owner disappears, SMX keeps the native tag as external by default. Choose **Remove last native link** during review to request removal when available. External and shared links stay protected. Only **Save changes** writes the reviewed scene.

With the isolated server stopped and the release plugin built by `uv run --locked smx-dev deploy`, run `uv run --locked python -m m6_probe`. The probe uses a temporary marked lab with synthetic tags with and without catalog mappings. It checks the stored scene after a restart. Browser captures are under `.dev/run/m6-review/`.

## M8 guided and free-form editing

Open [Guided Tagger](http://127.0.0.1:9998/plugin/smx/assets/index.html#guided-tagger) in the isolated development instance. Choose **Quick** or **Detailed**, then choose a scene. **Guided tagging** on scene detail opens the same workflow. Keep one editing tab per scene.

1. Review the roster. Add local unknowns or choose performers explicitly. In the guided roster each appearance starts collapsed, including new ones. Open its row to edit labels, timing and frames. Use **Explicit none** to confirm an empty roster. An unanswered roster keeps applicability undecided.
2. Use **Mark answered**, **Unknown**, **N/A** or **Explicit none** to record a review. **Clear review** reopens it. **Back**, **Next** and **Skip** navigate without marking a question. Choose a numbered step or use the chevrons to move through the strip. A check marks a reviewed step and the outline marks your current position. With the strip focused, use Left, Right, Home or End. Open **Questions by context** to jump or check coverage. Progress counts reviewed applicable prompts, including unknown and N/A. A confirmed empty roster excludes the pair question.
3. Choose a tile to stage a single-subject assignment. Its label includes the native tag ID and signature. Configure eligible tag signatures in **All Tags**. Only explicit library definitions supply options. Existing direct scene links remain separate under **Scene tags**. Use **Free-form → Relationships** for ordered groups, timed facts and role corrections. Choose **Guided** to return to the same draft.
4. **Review changes** shows one combined diff. Check retained hidden answers, tag ownership and performer links. **Back to editing** keeps the draft. **Cancel edits → Discard edits** clears it. Only **Save changes** commits to Stash.
5. **Pause** retains the draft for this tab. Choose the same scene again to resume. Reloading an editor or review also checks for recovery. The recovery copy includes unsaved metadata and staged frames. Use a private development session and discard drafts before leaving a shared device. Closing the tab can lose this copy. Invalid fields, disabled storage and quota limits can prevent caching. A warning identifies when to keep the current page open. A compatible older profile can be migrated after confirmation. This retains answers and returns to the first prompt. If the scene, primary file, definitions or instance changed, or the version is unsupported, export the recovery copy for manual reconciliation before discarding it. Never treat this copy as a backup of saved data.

With the guarded server stopped and the release staged under `.dev`, run `uv run --locked python -m m8_probe`. The probe starts its own disposable lab, checks cancellation, role changes, draft recovery, review and save failure, and verifies a successful write after restart. On Linux set `PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"` first. Synthetic screenshots are under `.dev/run/m8-review/`.
