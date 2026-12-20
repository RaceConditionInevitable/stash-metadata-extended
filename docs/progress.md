# Progress log

## 2026-12-17 M0A review gate

Windows NT 10.0.26300 x64, uv 0.6.5, default Python 3.10.11, uv selected CPython 3.12.4, Node 24.18.0, npm 12.1.0, standalone FFmpeg and ffprobe N-125875-g5d4d3bdc61-20260731. Local TCP table showed port 9998 free before setup. No production query, file comparison, plugin installation or AMV Analyzer work.

Added pyproject.toml and uv.lock, smx_dev.py and test_smx_dev.py. Updated .gitignore, README.md, docs/dev-environment.md and this log. .venv and .dev are local only. Dependency metadata checked for psutil BSD-3-Clause, PyYAML MIT, mypy, mypy-extensions and Ruff MIT, types-PyYAML Apache-2.0, typing-extensions PSF-2.0 and pathspec MPL-2.0. Setuptools build requirement pinned separately.

Official asset https://github.com/stashapp/stash/releases/download/v0.32.1/stash-win.exe downloaded via curl.exe -fLsS --proto '=https' before CLI setup. Get-FileHash matched the official GitHub release API asset digest 18f8d0dfc3a216b857bf79d9da2d37d32ca674784f4012073fc2c6420f4a82f0. CLI setup reused this verified file. The Python first-download branch was not independently exercised. Binary --version returned v0.32.1 (297623e8a) - Official Build - 2026-12-13 02:29:05. Verified --config, --host, --port and --nobrowser via --help. Consulted stashapp/stash tag v0.32.1 internal/manager/config/config.go, internal/manager/init.go, pkg/fsutil/dir.go and pkg/models/paths/paths.go. Used local schema introspection to correct initial invalid general config field names and verified native operations against the running server.

### Results

Exact developer commands are in [the runbook](dev-environment.md#running-m0a-on-windows-x64). Ran python scripts/validate_handover.py and repeated with the project interpreter. All three groups passed including 177 originals, 33 categories, 7 sample assignments and 21 scenarios. uv --no-cache sync created the lock and uv --no-cache sync --locked --offline resolved and audited 9 packages locally. Locked unittest -v passed 7/7 including port conflict, foreign PID, owner and confirmation, junction, traversal, hard link and environment. Ruff passed and mypy passed on both Python files with psutil imports untyped.

Ran setup, start, status, seed twice, stop, backup, restart and seed, stop, reset without confirmation (refused), reset --confirm RESET-SMX, fresh start/seed/stop, reset --restore 131971c3b3ff396c --confirm RESET-SMX and repeated start/status/seed/seed/stop/status using uv --no-cache run --locked smx-dev. Earlier bootstrap probes also invoked the Python functions directly. Verified snapshot restore through GraphQL and identical manifest SHA-256 ca4c8c1cbcb766f56799af407da40f1751a04eae864a82928eec13c44ff6065e across restart, regeneration and restore. Ten clips, two tags and three fictional performers. No production catalog imported. Final PID 29052 stopped and status returned Stopped.

### Failures, safeguards and limits

- Sandbox default uv cache denied access and offline sync initially lacked dependencies. Used --no-cache and approved PyPI downloads. Git required a per-command safe.directory override. Host mypy 0.910 failed on newer APIs, missing stubs and two typing issues. Fixed code and pinned compatible tools. PowerShell ConvertFrom-Json without -AsHashtable rejected Legacy and legacy keys. Python and byte comparisons succeeded.
- Sandbox Stash startup panicked resolving the Windows account profile after database migration. Terminated only the verified child. Normal profile execution succeeded. Stash calls user.Current even with explicit paths. Verified configured paths via GraphQL, startup config log, process identity, TCP listener and connected socket ownership before requests. No production endpoint or private library was inspected. This is application-level isolation. There was no OS-wide file or network audit, so zero incidental profile access cannot be certified.
- First successful launch performed Stash's automatic GitHub release check. Subsequent logs confirmed blocking via invalid loopback HTTP(S) proxy. This is not a firewall. Empty package sources, no plugins or scrapers, no inherited STASH variables. Windows notification initially failed with restricted PATH and was disabled. Stash warns about nightly FFmpeg version syntax. Generation and scan succeeded.
- No shutdown mutation in pinned schema. Stop rejects active jobs and uses Windows termination after PID, creation time, executable and arguments checks. Stopped snapshots preserve SQLite sidecars. No live DB manipulation. Requires a trusted local user and exclusive workspace access. Windows x64 only.

Stopped for M0A review. Next prompt after explicit acceptance only — “Implement M0B only according to ROADMAP.md and docs/dev-environment.md.” No commit or deployment.

## 2026-12-17 M0B review gate

User approved M0A. Committed its eight files on main as ea65b0b before starting M0B. M0B remains uncommitted.

### Design and files

- Verified v0.32.1 pkg/plugin/config.go, ui/v2.5/src/docs/en/Manual/UIPluginApi.md, pluginApi.tsx, index.tsx, internal/api/authentication.go and internal/manager/config/config.go against the local Windows binary. Checked the StashUI README for its direct entry behavior. No third-party plugin code reused or installed.
- plugin/smx.yml declares ui.javascript and ui.assets with / mapped to app. plugin/index.html loads Vite's relative module and CSS. src/plugin/entry.ts and navigation.ts add one link after the native brand. src/plugin/bootstrap.ts mounts and unmounts src/ui/Shell.svelte. A separate document isolates CSS. Library and About use hashes. The native collections and classic fallback use relative links. No React dependency, server, domain implementation or GraphQL writes added.
- package.json, package-lock.json, tsconfig.json, vite.config.ts and playwright.config.ts pin and configure the build and tests. Svelte 5.61.1, TypeScript 5.9.3, Vite 7.3.8, Vitest 4.1.12 and Playwright 1.66.0 on Node 24.18.0 and npm 12.1.0. Checked npm lock license fields including MIT, MIT-0, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, BlueOak-1.0.0 and CC0-1.0. Only the private project has no license field. Added bcrypt 4.3.0 (Apache-2.0) to pyproject.toml and uv.lock for temporary login tests.
- smx_dev.py adds guarded deploy, watch and test. test_smx_dev.py verifies plugin inventory refusal. tests/unit/shell.test.ts covers entry origin, observer disposal and shell lifecycle. tests/e2e/shell.spec.ts covers the real loader, keyboard and history, reload, fallback, disabled mode, login and simulated prefix. Updated README.md and docs/dev-environment.md.

### Verification and corrections

Follow [the exact command sequence](dev-environment.md#running-m0b). Installed pinned npm dependencies using npm.cmd install --save-dev --save-exact --ignore-scripts --no-audit --no-fund --cache .dev/tmp/npm. Repeated npm.cmd ci --offline --ignore-scripts --no-audit --no-fund with the same cache in a clean .dev/run copy. npm.cmd run build produced byte-identical output for all five deployed files. Removed the temporary copy after verification. uv --no-cache sync --locked resolved ten packages. Sandbox fetching setuptools failed once and approved sync succeeded.

- npm.cmd run check passed without errors or warnings. npm.cmd test passed 3/3. uv --no-cache run --locked python -m unittest -v passed 8/8. The handover validator passed all three groups. Ruff and mypy passed on both Python files after narrowing the optional npm path. git diff --check passed with Windows line ending notices.
- uv --no-cache run --locked smx-dev test started and stopped three private v0.32.1 instances. Playwright on installed Edge passed four cases across normal, disabled and authenticated configurations. The subpath case runs only in normal mode, so two other invocations report it skipped. First run exposed a duplicate path and a native dialog. Corrected the entry to resolve against /plugin/smx/javascript and used the dialog close control. Verified /plugin/smx/assets/index.html, JS, CSS, back/forward, reload, one entry after returning, native Scenes and password redirect followed by login. Disabled SMX left classic navigation available and returned HTTP 400 for the direct asset. Temporary credentials stayed out of process arguments and screenshots. No live proxy was configured. Playwright simulated /lab/ asset routing. The navbar selector and script path are specific to this pinned release.
- Tested smx-dev deploy, start, watch, status and stop with the same uv prefix. PID 15272 served index-C65EZO2o.js then index-BNU-GiIM.js after a source edit without restarting. The first watcher held the CLI lock between builds and the terminal did not deliver Ctrl+C. Ended the verified watcher by PID, start time, argv and cwd, then corrected lock scope. Retested with PID 29568. Status worked between builds, another source edit rebuilt and stop ended both the server and watcher. Refresh the browser to see changes. Manifest hot reload was not established.
- Final status Stopped. Local SMX remains deployed under .dev/plugins/smx. No production deployment or access. No M1 work.

Stop for M0B approval. Suggested next prompt after review — “Implement M1 only according to ROADMAP.md and docs/persistence.md.”

## 2026-12-17 M0B acceptance checklist after shell review

This review supersedes the earlier Library and About navigation description. Reviewed AGENTS.md, ROADMAP.md, ARCHITECTURE.md, docs/ui.md, docs/acceptance.md and docs/dev-environment.md. The previous shell exited to native collections and lacked the requested application routes. Kept the standard plugin entry and separate same-origin document. Added src/plugin/routes.ts, revised src/ui/Shell.svelte, tests/unit/shell.test.ts and tests/e2e/shell.spec.ts, and corrected README.md and docs/dev-environment.md.

- [x] Persistent header, responsive navigation and explicit Classic Stash exit. Dashboard is the default and fallback for unknown fragments.
- [x] Ten internal routes verified by heading, URL and active link. Dashboard, Scenes, Characters, Unknown Characters, Categories, All Tags, Songs, Guided Tagger, Rules & Profiles and Saved Filters retain the same navigation element. The nine future views show an unavailable message.
- [x] Playwright on installed Edge and Stash v0.32.1 verified keyboard entry, back, forward, refresh on Saved Filters, classic return and re-entry. No duplicate navigation or classic entry.
- [x] Mount and cleanup verified. Vitest checked a single hash listener and removal of the same callback. Playwright dispatched persisted and non-persisted pagehide events to verify retention and unmount. Classic navbar font and color matched before and after the visit. No SMX root or plugin stylesheet remained in classic.
- [x] Verified relative JS and CSS assets, mobile navigation without horizontal overflow at 375 px, simulated /lab/ deep link, password login and disabled plugin behavior.
- [x] Built, deployed and watched the shell using the existing commands below. The server requires no Node or watcher at runtime.
- [x] No functional browsers, GraphQL data integration, engine, persistence, tagging or production work. Dev Stash and watch stopped. M0B remains uncommitted for review.

### Commands and results for this revision

- npm.cmd run check passed with zero errors and warnings. npm.cmd test passed 3/3 Vitest cases. npm.cmd run build passed. The final build inventory and file hashes matched the deployed plugin.
- uv --no-cache run --locked smx-dev deploy passed. Ran uv --no-cache run --locked smx-dev start, then uv --no-cache run --locked smx-dev watch. Editing dashboard copy changed index-ChZ2EgCS.js to index-BweljJIr.js in the deployed output. The watcher exited successfully after uv --no-cache run --locked smx-dev stop. The following browser suite loaded the new bundle.
- uv --no-cache run --locked smx-dev test passed four applicable Playwright cases across three configurations. The simulated prefix case runs only in normal mode, with two intentional skips in disabled and auth modes. The first run matched the Dashboard paragraph in a placeholder text assertion. Changed the assertion to match the exact heading and reran all modes successfully.
- uv --no-cache run --locked python -m unittest -v passed 8/8 safeguards. uv --no-cache run --locked python scripts/validate_handover.py passed all three groups. uv --no-cache run --locked smx-dev status reported Stopped.

Remaining limits include the simulated prefix instead of a deployed reverse proxy, synthetic pagehide checks for browser cache behavior, and the version-specific classic navbar selector. Refresh after watch builds and restart for manifest changes. Stop here for M0B review.

## 2026-12-17 M1 feasibility review gate

Committed the approved M0B changes as 9ecd3ce before M1. M1 remains uncommitted. [Capability matrix and adapter decision](persistence.md#m1-results-on-windows-x64-17-december-2026) and [reproduction instructions](dev-environment.md#running-m1) cover the measurements and limitations.

### Acceptance checklist

- [x] Introspected the official local Stash v0.32.1 build 297623e8a. Both schema numbers are 86. Validated GraphQL operations and compared regenerated types and the schema fingerprint before synthetic writes.
- [x] Verified partial, full and remove behavior on scenes and tags. Namespaced JSON strings, exact-match filters, sentinel preservation, malformed and future-version handling and HTTP 200 GraphQL errors were exercised. Map-valued custom fields failed on both types.
- [x] Appended one native scene tag in the disposable lab and verified existing tags, performers, title and custom fields. Observed last-writer-wins behavior for stale native writes and plugin settings. Tested reread conflict detection.
- [x] Tested 1,024, 65,536 and 262,144 ASCII bytes in scene and tag fields and plugin config. A 210-item, 30,463-byte registry survived config replacement and explicit reapplication, helper export and reimport, restart and stopped backup restoration.
- [x] Verified the raw helper's synchronous response, plugin-directory write permission and separate SQLite file. The queued task returned a job ID and finished. Of two simultaneous writes against revision zero, one succeeded and one reported a conflict. The final ping took 91 ms.
- [x] Verified the known PNG round trip and SHA-256, rejected SVG and traversal arguments, and got HTTP 401 without a session. Edge decoded the helper image after login and captured a 320×180 PNG from the one-second video frame.
- [x] Checked the contents of the native object ZIP. After explicit removal of both probe fields, authenticated multipart import restored the exact original field maps. The separate stopped snapshot also restored settings, helper registry and image. The temporary lab and its snapshot were removed.
- [x] Verified the original UI-only shell build and mount/exit behavior. No helper, data integration or runtime changes shipped in the M0B shell. No production, catalog or AMV Analyzer work.

### Files, commands and results

- Added src/adapters/stash/probe.graphql, generated.ts and probe.ts, tests/unit/probe.test.ts, tests/m1/schema.mjs, live.ts, helper.py and browser.ts, and m1_probe.py. Updated smx_dev.py to preserve only the managed SMX plugin settings and share connection verification with the probe. Updated package.json, package-lock.json, tsconfig.json, docs/dev-environment.md, docs/persistence.md and this log.
- Installed exact versions through npm.cmd install --save-exact --ignore-scripts --no-audit --no-fund --cache .dev/tmp/npm with zod@4 and a separate --save-dev invocation for graphql@16, @graphql-codegen/core@4, @graphql-codegen/typescript@4 and @graphql-codegen/typescript-operations@4. Checked package-lock license metadata. All dependencies declared licenses. The new direct packages use MIT and the expanded dependency set also includes 0BSD. Consulted the official tagged raw plugin example, operation resolver and asset routes for interface behavior. No third-party plugin installed.
- npm.cmd run check returned zero errors and warnings. npm.cmd test passed 11/11 across two files. npm.cmd run build passed and the output inventory matched the deployed shell. uv --no-cache run --locked python -m unittest -v passed 8/8. uv --no-cache run --locked python scripts/validate_handover.py passed all three groups.
- .venv/Scripts/ruff check --no-cache m1_probe.py tests/m1/helper.py smx_dev.py test_smx_dev.py and .venv/Scripts/mypy --cache-dir .dev/tmp/check smx_dev.py test_smx_dev.py m1_probe.py tests/m1/helper.py passed.
- uv --no-cache run --locked python -m m1_probe passed the complete disposable test, including snapshot ee342722ec2c4058. uv --no-cache run --locked smx-dev test passed four applicable Playwright cases across normal, disabled and authenticated modes. The prefix test is skipped by design in two modes. uv --no-cache run --locked smx-dev status reported Stopped.

### Failures and remaining decisions

Initial checking detected an optional stdin line in the Node transport. The first live run exposed an FFmpeg file lock during temporary cleanup. After verifying ownership, path, stopped state and binary digest, removed only that disposable directory. Added bounded Windows cleanup retries and reran successfully. The original CLI also regenerated config without preserving plugin settings, so startup now retains only plugins.settings.smx. The helper is installed in test copies only.

Use versioned string fields for the proven native primitive. The transactional helper is a candidate for registries and assets. Production runtime distribution and permissions are unresolved. The native APIs have no proven atomic conditional write, and a helper transaction cannot cover native Stash updates. Size samples are lower bounds. General image upload and cross-platform behavior remain unverified. These constraints need review before production persistence decisions.

Stopped at M1. No M2 work. Next prompt only after review and explicit authorization — “Implement M2 only according to ROADMAP.md and the approved persistence constraints.”

### M1 documentation clarification

Expanded docs/persistence.md after reviewing the M1 adapter, live, helper and browser probes. Documented lost-update timing, the limits of partial writes, and the difference between fixed-image storage and frame capture. Later safeguards and end-to-end image tests are proposals only. Documentation-only change. No runtime tests rerun. No M2 work.
User approved M1 for commit with one editing tab per scene. Recorded this scope in docs/decisions.md and docs/persistence.md. No further concurrency or image work requested at this gate.

## 2026-12-17 M2 domain engine review gate

Recorded the approved single-tab assumption in docs/decisions.md and docs/persistence.md before committing M1 as 066a997. The known concurrent-tab limitation requires no further work for M2. Image input and capture constraints remain as documented.

Implemented the offline TypeScript model in src/core/model.ts, src/core/time.ts, src/core/relationships.ts and src/core/validate.ts. Added tests/unit/domain.test.ts and tsconfig.core.json. See [the domain contract](data-model.md#m2-offline-engine-contract) for interpretation of fixture defaults, timing and cross-assignment exclusivity. No new dependencies.

### Acceptance checklist

- [x] Strict versioned scene, registry and tag definition schemas. One JSON-string scene boundary, explicit scope, revision checks and structured diagnostics for invalid or unresolved references.
- [x] Separate local characters and appearances, default appearance construction, unknown usage IDs and links to performers or recordings without replacing local IDs. Reserved song and recording identities only.
- [x] Named typed slots, minimum and maximum counts including unlimited groups, duplicate policies, per-participant exclusivity, optional and required slots, ordered roles and canonical unordered participant sets.
- [x] Glasses accepts separate wearers. Fighting validates distinct participants independently of the scene signature. Defeat preserves direction and yields two views of a4. Protection supports groups. Repeatable facts and nonrepeatable duplicates tested separately.
- [x] Half-open interval bounds, unknown versus whole-file timing, sort order, overlapping usages and timestamp-only references tested. Review contexts distinguish all four states and explicit negatives. Drafts and provenance survive serialization.

### Commands and outcomes

- npm.cmd test passed 46/46 across three files, including 35 M2 tests running in Node against the supplied JSON fixtures and all 177 original plus 10 example definitions. The first 40 passed. A follow-up check showed Zod skipped an own __proto__ key in a record. Added prevalidation and a regression test. The first extended run passed 45/46 because the test constructed malformed JSON with a trailing comma. Corrected the test input and reran successfully.
- npm.cmd run check passed with zero errors and warnings. node_modules/.bin/tsc.cmd -p tsconfig.core.json passed without DOM or Node ambient types.
- uv --no-cache run --locked python scripts/validate_handover.py passed all three groups. npm.cmd run build passed. Compared generated inventory and file hashes with the deployed UI-only shell and found them identical. uv --no-cache run --locked smx-dev status returned Stopped.

The supplied catalog and fixtures remain unchanged. No live Stash operations, native projections, persistence writes, UI features or M3 implementation were added. The M2 gate is offline. The caller must supply scoped records and stable IDs. The engine handles one selected file per scene document. No open M2 test failures. The user approved M2 for commit.

Stop here. Suggested next prompt only after acceptance — “Implement M3 only according to ROADMAP.md, docs/synchronization.md and the approved single-tab scene editing assumption.”

## 2026-12-17 Roadmap refinement after M2

Documentation only. Revised ROADMAP.md, docs/ui.md and docs/acceptance.md and added a delivery cross-reference to ARCHITECTURE.md. Preserved approved M0A–M2 records and existing domain, storage and plugin boundaries. M3 remains next. M3A, M4A, M5A and M12A are sequential review gates.

Planning decisions for review include retaining M3 as the synchronization contract before reusable UI, using validated profiles in M8 before M10 authoring, extending the M4A list in M9 and adding song usage criteria there in M11. M12A covers the daily interface through M12. Migration and Analyzer routes have their own later gates. The M3 regression checklist now follows the approved single-tab assumption while retaining stale snapshot checks. The M1 storage and image limits still apply.

Validation used a read-only Python Markdown check against Git HEAD and src/plugin/routes.ts, plus git diff --check. Passed 20 ordered gates, 16 future regression rows, 15 UI contracts including M0B, 10 existing fragment IDs, 31 local links and anchors across the four planning documents, and preservation of historical entries. No runtime tests were run. No UI, domain or deployment changes. Stop for roadmap review before any implementation.

## 2026-12-17 M3 synchronization review gate

Committed the five reviewed roadmap and UI documentation files as 8f51334. M3 remains uncommitted for review.

- Added src/core/sync.ts, extended optional lastProjection owners in src/core/model.ts and made runtime imports in model.ts and validate.ts Node-compatible. Added src/adapters/stash/sync.ts, Sync and Links in probe.graphql and probe.ts, and regenerated generated.ts using tests/m1/schema.mjs generate against the temporary pinned schema. Documented decisions and recovery in docs/synchronization.md.
- Added tests/unit/sync.test.ts, tests/m3/sample.ts and live.ts, m3_probe.py and shared the guarded m1_probe.py transport. The injected catalog supplies fresh scoped IDs and definitions. No registry writes, catalog import, new dependencies, UI changes, M3A or production access.
- Windows build 26300, Node 24.18.0, local Python 3.12, Stash v0.32.1 297623e8a. npm.cmd test passed 54/54 including ownership, legacy adoption, unknowns, conflict decisions, drift and three-way review. npm.cmd run check passed with zero warnings/errors. node_modules/.bin/tsc.cmd --noEmit and -p tsconfig.core.json passed. Initial type checking caught missing optional preview properties on blocked results, corrected before final checks.
- .venv/Scripts/ruff check --no-cache m1_probe.py m3_probe.py and .venv/Scripts/mypy --cache-dir .dev/tmp/check m1_probe.py m3_probe.py passed. .venv/Scripts/python scripts/validate_handover.py passed all three groups. npm.cmd run build twice produced identical paths and SHA-256 hashes for five files. No Playwright run for this API-only gate.
- uv --no-cache run --locked python -m m3_probe passed on ten disposable scenes. Verified schema, stale custom field, changed preview, duplicate save guard, missing native ID, combined update, two wearers down to one, explicit removal, no-op, unrelated fields and associations, lost response, simulated tag-only partial write, reviewed recovery and external removal. An intermediate run expected an empty missing-ID result. Stash rejected the Links query instead. Corrected the assertion and reran successfully. An invalid performer rejected a combined mutation with no observed change. This single rollback case cannot establish general atomicity. Lab stopped and removed.
- Keep one editing tab per scene. No CAS, no same-set intent detection. Registry provider integration remains with the owning workflows. The shell does not expose editing yet.

Stop at M3. Suggested next prompt only after review and separate authorization — “Commit the approved M3 changes and implement M3A only according to ROADMAP.md, docs/ui.md and docs/acceptance.md.”

## 2026-12-17 M3A UI foundation review gate

Committed the 14 approved M3 files as 154904f. M3A is uncommitted for review.

- Added Theme, Card, TagChip, TagSelector, Field, Breadcrumbs, Confirm, Review and Notice in src/ui/shared. Updated src/ui/Shell.svelte and src/plugin/routes.ts. The shell shares scoped theme tokens, preserves all ten destinations and loads src/ui/dev/Gallery.svelte only in playground mode. The gallery demonstrates responsive cards, fixtures, stable encoded IDs, missing records, selection, draft review, simulated conflicts and status announcements. Returning from a detail preserves list controls, page, scroll and focus in the mounted gallery. Reload resets fixture state.
- Updated package.json, vite.config.ts and smx_dev.py for separate build directories, guarded local playground installation and automatic release restoration during browser tests. Added tests/unit/components.test.ts and extended tests/e2e/shell.spec.ts. See [local instructions](dev-environment.md#m3a-component-gallery). No new dependencies, library writes, production access or M4 features.
- Windows build 26300, Node 24.18.0, Vite 7.3.8, Svelte 5.61.1, Python 3.12 and pinned Stash v0.32.1. npm.cmd test passed 70/70 across five files. npm.cmd run check passed with zero errors and warnings. node_modules/.bin/tsc.cmd --noEmit and node_modules/.bin/tsc.cmd -p tsconfig.core.json passed. .venv/Scripts/ruff check --no-cache smx_dev.py and .venv/Scripts/mypy --cache-dir .dev/tmp/check smx_dev.py passed. .venv/Scripts/python -m unittest -q passed 8/8 and .venv/Scripts/python scripts/validate_handover.py passed all three groups.
- uv --no-cache run --locked smx-dev test passed seven applicable Edge journeys across four server runs. Two covered the gallery including light/dark, narrow preview, 375 px, list/detail history, keyboard selection, error focus, dialog containment, Escape, cancellation, confirmation, retry, dismissal, reload, no non-GET/HEAD requests during fixture use and a simulated /lab/ prefix. Five covered the release shell including direct gallery URL fallback, ten routes, lifecycle, Classic return, CSS isolation, prefix, disabled plugin and login. Other mode-specific cases skipped by design. No actual proxy or manual screen-reader test.
- npm.cmd run build and npm.cmd run build:playground reproduced both tested inventories and SHA-256 hashes. The CLI checked gallery route, fixture, control and CSS markers for inclusion and exclusion. The release shell remains installed in .dev. .venv/Scripts/python -m smx_dev status reported Stopped.
- Initial checks flagged reactive bindings, a duplicate fixture declaration and CLI dispatch typing. Fixed all three. The first Edge run exposed Tab leaving the modal. Added explicit forward and reverse wrapping and verified both. Running Python safeguards during browser profile cleanup produced four filesystem errors. Repeating separately succeeded without relaxing the guards.

Stop for M3A review. Suggested next prompt only after acceptance — “Commit the approved M3A changes and implement M4 only according to ROADMAP.md, docs/ui.md and docs/acceptance.md.”

## 2026-12-17 M3A Graphite revision — awaiting visual approval

Read CODEX-M3A-REVISION.md, the visual brief, reference README and Graphite tokens. Inspected all eleven local mockups. Kept the standard Svelte plugin and ten product destinations. The approved M3 commit remains 154904f. M3A and this revision remain uncommitted. No core, storage, schema, synchronization, catalog or production changes. No M4 implementation.

### Changes

- src/ui/Shell.svelte and src/ui/shared/Theme.svelte provide the compact default Graphite shell, light variant, grouped rail, remembered desktop expansion, mobile drawer and Classic exit. Local storage contains only the navigation preference. Updated shared Card, TagChip, Notice and Confirm. Added MediaGrid, media.ts, Toolbar and Workspace. The 320px workspace docks at 1480px available width and supports manual overlay there. Applied and draft conditions, notes and selection belong to the view.
- src/ui/dev/Preview.svelte, Collection.svelte, Artwork.svelte, fixtures.ts and the existing Gallery.svelte compose the fixture selector, 36 scenes, 24 portraits per character view, 177 original catalog SVGs via image URLs, nested examples, albums, detail, guided selection, review and staged editor. Development-only vector scenes and portraits are original illustrations. No prototype runtime, production data queries, playback, real rule evaluation, durable edits or library writes. The illustrative filters use local subsets. Their advanced controls only demonstrate layout. Leaving the development gallery or reloading resets fixture state.
- Extended smx_dev.py bundle checks, tests/e2e/shell.spec.ts and tests/unit/components.test.ts. Linked docs/design-system.md from AGENTS.md, ROADMAP.md, docs/ui.md and docs/acceptance.md. Updated docs/dev-environment.md. No dependency changes.

### Real browser evidence

[Open the local review index](../.dev/run/m3a-review/index.html) for 34 original viewport PNGs in .dev/run/m3a-review. Files are ignored development artifacts. Playwright refreshes the PNGs at the same names. The local index groups them by viewport. The screenshot tests measure complete tiles including the text below each image. Values below are columns × fully visible rows, followed by rounded tile width in CSS pixels. Default rail collapsed, workspace closed, Graphite, continuous grid.

| View | 1920 × 1080 | 1440 × 900 | 375 × 812 |
|---|---|---|---|
| Scenes | 5 × 3, 357 | 4 × 3, 329 | 1 × 2, 343 |
| Characters and unknowns | 7 × 2, 251 | 5 × 1, 261 | — |
| Tags | 10 × 4, 172 | 7 × 3, 183 | 2 × 2, 168 |
| Categories | 6 × 2, 295 | 5 × 2, 261 | — |
| Songs | 9 × 3, 193 | 7 × 3, 183 | — |

The scene, tag and category columns match the wide targets. Seven portraits fit at 251px with the required gutters, as in mockup 02. Restricting the grid to six would enlarge portraits and reduce vertical capacity. At 900px height the second portrait row extends below the viewport. The category toolbar adds a row over the reference. All twelve groups still fit at 1920. The selector and theme controls in the development header distinguish fixture views from real navigation. The narrower overlay retains the underlying grid. Checked the screenshots for toolbar alignment, label readability, contrast, original SVG proportions and edge spacing. Reduced overlay dimming and reserved the rail accent for the current route. At 375px two 168px tag tiles avoid a single stretched icon. Dashes indicate no density measurement for that combination.

### Commands and results

- Windows build 26300, Node 24.18.0, local Python 3.12, Vite 7.3.8, Svelte 5.61.1, installed Edge and guarded Stash v0.32.1 at 127.0.0.1:9998. npm.cmd test passed 76/76 including M3 and separate selection/open actions. npm.cmd run check passed with zero warnings and errors. node_modules/.bin/tsc.cmd --noEmit and node_modules/.bin/tsc.cmd -p tsconfig.core.json passed.
- .venv/Scripts/ruff check --no-cache smx_dev.py and .venv/Scripts/mypy --cache-dir .dev/tmp/check smx_dev.py passed. .venv/Scripts/python -m unittest -q passed 8/8 while stopped. .venv/Scripts/python scripts/validate_handover.py passed all three groups. git diff --check passed with Windows line ending notices.
- uv --no-cache run --locked smx-dev test passed 10 applicable Playwright cases across playground (5), normal release (3), disabled (1) and authenticated (1). Verified rail persistence and independent scrolling, drawer, keyboard, history, focus, sizes, grid/list, pagination, draft retention between panels, responsive docking, clear and remove, image decoding, no horizontal overflow in captures, no fixture write requests, Classic fallback, shell lifecycle, login, relative assets and release exclusion. Other mode combinations skipped by design. Prefix was simulated. No actual proxy or manual assistive technology session.
- npm.cmd run build and npm.cmd run build:playground matched the corresponding tested folders by relative path and SHA-256 using Get-FileHash. .venv/Scripts/python -m smx_dev status reported Stopped. Local release shell restored.
- Early checks caught a missing matchMedia implementation in jsdom, Svelte binding and CSS warnings, and two desktop tests targeting hidden as well as visible fixture controls. Switched to the bound viewport width, resolved warnings and scoped control lookups to visible roles and the active panel. Reran the full checks after correction.

Stop for M3A visual review. Only after explicit acceptance, suggested next prompt — “Commit the approved M3A revision and implement M4 only according to ROADMAP.md, docs/design-system.md, docs/ui.md and docs/acceptance.md.”

### M3A inspector follow-up

Updated src/ui/dev/Collection.svelte and Preview.svelte to inspect scenes from both grid and list and open the displayed record from every populated inspector. Category drill-down remains available. Toolbar inspection defaults to the first visible item on the current page when nothing is selected. Scene detail uses the existing composition. Other detail previews use local item art and metadata within the originating gallery. No new product routes or API calls. Updated docs/design-system.md and tests/e2e/shell.spec.ts.

On the same Windows and Stash v0.32.1 environment, npm.cmd run check passed without warnings, npm.cmd test passed 76/76, and node_modules/.bin/tsc.cmd --noEmit and -p tsconfig.core.json passed. uv --no-cache run --locked smx-dev test passed all ten applicable browser journeys, including inspector-to-detail navigation for six item types, return focus and retention of filters and draft notes. Added two scene inspector captures to the [local review index](../.dev/run/m3a-review/index.html), now 36 PNGs. npm.cmd run build and npm.cmd run build:playground matched the tested inventories by SHA-256. .venv/Scripts/python -m smx_dev status reported Stopped. Await M3A approval before M4.

### M3A approval

The user approved Graphite and the inspector follow-up. The design system and development gallery supersede the one-off revision prompt, prototype, mockups and duplicate SVGs. Moved the supplied materials to ignored .dev/run/m3a-source before staging. The original catalog remains unchanged. The verification results above cover the approved implementation. M4 has not started.

## M4 work in progress — handoff

M4 implementation is present but has not reached its acceptance gate. The work adds a taxonomy registry helper, typed tag queries and writes, category graph validation and planning, category/tag routes and editors, plus isolated synthetic Stash browser journeys. The original 177 catalog entries and SVGs remain guarded by the build check. No production instance or real catalog data was used.

### State and verification

- `npm.cmd run check`, `node_modules/.bin/tsc.cmd --noEmit`, and `node_modules/.bin/tsc.cmd -p tsconfig.core.json` passed earlier in this M4 session. `npm.cmd test` passed 104 tests across eight files earlier.
- Ruff, mypy, Python unit tests (8), and `scripts/validate_handover.py` passed in the latest completed check. `git diff --check` passed with Windows line-ending notices.
- Synthetic M4 browser journeys previously passed through restart, backup restore, interrupted batch recovery, category moves/conversions, and preservation of native genre parents and unrelated tag fields. A subsequent run adding direct route, refresh, history, focus, and narrow-screen checks was interrupted by the user before completion. `uv --no-cache run --locked smx-dev test`, final repeat-build inventory comparison, and visual review remain outstanding.
- Work is uncommitted. The current isolated dev Stash was stopped for testing. Check `uv --no-cache run --locked smx-dev status` before resuming; start the user's playground only after confirming the isolated lab is clean.

### Resume

Review the M4 diff, finish the outstanding browser and build checks against disposable `.dev` data, inspect the saved `.dev/run/m4-review` screenshots, then record results here. Do not start M4A. Stop for M4 acceptance review before proceeding.

## M4 acceptance review · 18 December 2026

The handoff implementation was already committed as 1bdab64. Reviewed the category graph and edit planner, Stash adapter, plugin helper, Svelte views and test changes. Fixed tests/e2e/taxonomy.spec.ts to scope active navigation to the drawer and assert aria-current explicitly. The initial Svelte check caught an unsupported Playwright current option. Added the separate M4 probe and recovery instructions to docs/dev-environment.md.

Windows x64, Python 3.12, pinned Stash v0.32.1 on 127.0.0.1:9998. Only synthetic data in the guarded dev environment.

- npm.cmd run check passed with zero warnings after the fix. node_modules/.bin/tsc.cmd --noEmit and node_modules/.bin/tsc.cmd -p tsconfig.core.json passed. npm.cmd test passed 104/104 across eight files.
- .venv/Scripts/ruff check --no-cache and .venv/Scripts/mypy --cache-dir .dev/tmp/check passed on smx_dev.py, m1_probe.py, m4_probe.py and plugin/taxonomy.py. .venv/Scripts/python -m unittest -q passed 8/8. .venv/Scripts/python scripts/validate_handover.py passed all three groups including 177 descriptions and SVGs.
- uv --no-cache run --locked smx-dev test passed the ten applicable shell and gallery journeys across playground, normal, disabled and authenticated modes. Prefix simulated. Other modes skipped by design.
- uv --no-cache run --locked python -m m4_probe initially failed listener verification in the sandbox. Approved rerun passed write, restart and restore in separate browser runs, including all seven direct routes, refresh, history, focus, active navigation, narrow layouts, explicit mapping, ambiguous Pop/Rap, two membership paths, migration review, interrupted bulk save recovery, move cancellation, conversion preview, deletion, native parent and unrelated field preservation. The lab was removed. smx-dev status reported Stopped before and after.
- npm.cmd run build and npm.cmd run build:playground repeated with identical relative paths and SHA-256 hashes for all six files per variant. Initial comparison to the tested folders differed only in smx.yml. Reproducing the dev interpreter binding in memory matched both tested folders byte for byte. Vite warned about chunk size and removed Zod annotations.
- Reviewed [seven local screenshots](../.dev/run/m4-review/index.html) at 1920×1080, 1440×900 and 375×812. Square artwork and missing states align, forms remain bounded and the narrow editor stacks with wrapped IDs. Small synthetic collection, Graphite captures only. Light theme checked in the gallery. No real proxy, production deployment or manual screen-reader session. Single-tab editing and separate registry backup constraints remain.

Stop for M4 review. Suggested next prompt after acceptance — “Commit the approved M4 follow-up and implement M4A only according to ROADMAP.md, docs/design-system.md, docs/ui.md and docs/acceptance.md.”

### M4 follow-up · separate Add and Edit actions

Updated docs/ui.md and src/ui/taxonomy/{Browser,Manager,TagEditor,Taxonomy,ReviewChanges}.svelte and routes.ts. The category overview and All Tags now offer their respective Add actions. Inspectors and detail views edit the specific record. Removed the category picker. The existing manage URL opens Add category. A branch preselects the parent for a new child and a leaf preselects membership for a new tag.

Added creation validation in src/core/taxonomy.ts and typed native creation in src/adapters/stash/{probe.graphql,generated.ts,probe.ts,taxonomy.ts}. Regenerated with node tests/m1/schema.mjs generate against the guarded v0.32.1 introspection. Stash allocates the ID before SMX can attach the extension. An interruption before journaling can leave an unclassified native tag. Check All Tags and edit that record. After journaling, resume through pending review. No automatic retry or rollback.

Same Windows lab. Updated tests/unit/taxonomy-store.test.ts and tests/e2e/taxonomy.spec.ts. Initial checks found an out-of-order derived declaration and a browser assertion matching a hidden card as well as the detail description. Reordered declarations and scoped the assertion to the paragraph. npm.cmd run check and both tsc commands above passed, npm.cmd test passed 105/105 including interrupted creation. uv --no-cache run --locked smx-dev test passed the ten applicable shell journeys. uv --no-cache run --locked python -m m4_probe passed write, restart and restore including both inspector actions, parent and leaf defaults, duplicate detection, cancellation, native creation and narrow direct navigation. Other modes skipped by design. Repeated npm.cmd run build and npm.cmd run build:playground matched all six files per tested variant after dev interpreter binding. Reviewed updated Graphite action layouts in the local screenshot index. Stop for M4 review. Next prompt remains as above.

### M4 follow-up · artwork and catalog page

Updated docs/ui.md and docs/dev-environment.md. In src/ui/taxonomy, Artwork, Picture, upload.ts and catalog.ts provide previews and file selection for Manager and TagEditor. Browser, Catalog, Taxonomy, ReviewChanges and routes.ts separate the 177 searchable path mappings from tag creation and editing. Explicit artwork selection updates Classic Stash. Mapping alone leaves native artwork unchanged. No backfill on load. Existing SMX-only built-in artwork can be applied explicitly in the tag editor.

Updated plugin/taxonomy.py, src/core/taxonomy.ts and src/adapters/stash/{artwork,taxonomy,probe,generated}.ts and probe.graphql. Regenerated the image_path query using tests/m1/schema.mjs generate against the verified v0.32.1 disposable lab. Store normalized PNGs by SHA-256 in a separate table of the helper database after confirmation. The native write journal references the stored bytes, and saves verify the native response and image hash. No automatic orphan deletion. Mapping swaps can resume even if only one of two writes completed. Added test_taxonomy_artwork.py, tests/unit/artwork.test.ts and coverage in tests/unit/taxonomy-store.test.ts and tests/e2e/taxonomy.spec.ts.

Checks on the same Windows environment, 18 December 2026

- The initial read-only inspection found no remaining process marker, so all API probes ran in marked temporary labs. Native tagUpdate returned identical PNG bytes. Replacing or clearing a freshly written image twice encountered a Windows blob rename lock, including without fetching it. The same replacement after restart succeeded. Surface an unverified save and retain the operation for explicit review. No bypass of Stash storage. Imported images become still PNGs up to 1024 px, with additional downscaling to fit the helper limit. Static SVG accepts a limited set of geometry and attributes.
- npm.cmd run check passed without warnings, node_modules/.bin/tsc.cmd --noEmit and -p tsconfig.core.json passed, npm.cmd test passed 109/109. .venv/Scripts/python -m unittest -q passed 10/10 and scripts/validate_handover.py passed all groups. Ruff check --no-cache passed on the helper and new test. Mypy initially resolved the helper twice via its namespace package. .venv/Scripts/mypy --explicit-package-bases --cache-dir .dev/tmp/check plugin/taxonomy.py test_taxonomy_artwork.py passed.
- uv --no-cache run --locked smx-dev test passed ten applicable shell journeys. uv --no-cache run --locked python -m m4_probe passed write, restart and restore after scoping a hidden-link assertion to the tag form and requesting eager decoding for offscreen catalog icons during capture. Other modes skipped by design. Verified JPEG category persistence, invalid input rejection, PNG tag upload, built-in icon on creation, mapping search, ambiguous display names, narrow navigation, SVG replacement and removal on restored records, and image dimensions on the actual Classic Stash detail page. GIF and WebP were not separately exercised. Lab removed and smx-dev status reported Stopped.
- npm.cmd run build and npm.cmd run build:playground matched all six files in each tested variant after dev interpreter binding. Reviewed Graphite captures at both desktop sizes and 375 px. [Local review index](../.dev/run/m4-review/index.html) now contains nine screenshots. Prefix remains simulated.

Stop for M4 review. Next prompt after approval — “Commit the approved M4 changes and implement M4A only according to ROADMAP.md, docs/design-system.md, docs/ui.md and docs/acceptance.md.”

### M4 approval

The user approved M4 for commit. Moved M3, M3A and M4 into the completed table in ROADMAP.md and updated the sequence summaries. Compared all 20 milestone rows against git show HEAD:ROADMAP.md before staging. Their text and order matched exactly. The preceding test results cover the approved implementation. Only documentation changed during approval. M4A remains unstarted.

Next prompt — “Implement M4A only according to ROADMAP.md, docs/design-system.md, docs/ui.md and docs/acceptance.md.”

### Public README after M4

Replaced the archive setup and handover instructions in README.md with a public project overview, M4 status, isolated Windows setup, sample workflow, storage notes and test commands. Verified all ten local Markdown links with Test-Path, checked .venv/Scripts/python -m smx_dev --help against the documented commands and ran git diff --check successfully. Documentation only. No runtime tests repeated. M4A remains next.

### 2026-12-19 · Linux x64 compatibility through M4

CachyOS x86_64, uv Python 3.12, local Node 24.18.0 and npm 11.16.0, system FFmpeg and ffprobe n9.1. No global installation. The official https://github.com/stashapp/stash/releases/download/v0.32.1/stash-linux matched the GitHub release SHA-256 `56d5ed536c31e1cebf64c0f1350d80f50bd82a9393b0a63d7d28dcf8630f0842` and reported v0.32.1 (297623e8a).

- Updated smx_dev.py and test_smx_dev.py for native tools, executable permissions, process sessions, loopback binding, temporary directories, lock contention and symlink protection. Updated m1_probe.py, playwright.config.ts and tests/m1/browser.ts for Linux labs and Chromium. Added Linux instructions in README.md and docs/dev-environment.md.
- Sandbox DNS and socket access failed. Ran downloads and guarded integration with approval. Playwright used its Ubuntu fallback headless shell on CachyOS. Initial mypy errors on Windows attributes were resolved with platform guards. All three live probes initially failed with EAGAIN on synchronous stdin. Changed tests/m1/schema.mjs to consume the JSON stream asynchronously. The pinned schema matched unchanged.
- Ran `uv --no-cache sync --locked`, `smx-dev setup`, locked `npm ci --ignore-scripts --no-audit --no-fund --cache .dev/tmp/npm` and `node_modules/.bin/playwright install chromium --only-shell`. Local tools on this laptop use `export PATH="$PWD/.dev/node/bin:$PATH" PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"` from the repository root.
- Passed `npm run check`, `npm test` (109), local `tsc --noEmit` and `tsc -p tsconfig.core.json`, `python -m unittest -q` (11), `python scripts/validate_handover.py`, Ruff check and mypy on the three changed Python files.
- Passed `smx-dev deploy`, start, status, seed twice with identical mapping hashes, stop and test. Both builds and all four browser modes ran on 127.0.0.1:9998. `python -m m4_probe` passed writes, restart and restore with synthetic data. `python -m m3_probe` passed synchronization and failure recovery.
- `python -m m1_probe` passed persistence, helper, authentication, image and native ZIP checks. Final `smx-dev status` reported stopped. Windows was not rerun. Next step is review of Linux compatibility only.

## 2026-12-19 · M4A scene browser and playback review

Committed the approved Linux changes as `f881e4f` before starting M4A. M4A remains uncommitted. No M5 work or production access.

- Added the scene list and detail routes in src/plugin/routes.ts, src/ui/Shell.svelte and src/ui/scenes/{Scenes,Browser,Choices,Detail,Media,Metadata}.svelte. Reused the Graphite workspace, cards, grid, toolbar, chips, breadcrumbs and notices. Adjusted shared Toolbar, Card, Workspace and Breadcrumbs for paged sorting, scene geometry, overlay contrast and history return. Applied and draft conditions remain separate. Only history state stores view settings, filters, focus and scroll.
- Updated src/adapters/stash/{probe.graphql,generated.ts,probe.ts} and added scenes.ts. Regenerated the operations using `node tests/m1/schema.mjs generate` with guarded introspection. Schema fingerprint remained a11f38d2ef5f74e22161f6daabd28bbec9df3b50f2885b57a6656ad1b07e5a22. Native search uses page sizes up to 50 and filter choices in pages of 12. Media routes are constrained to the requested scene and prefix. The browser uses its session cookie. No signed credentials enter history.
- Added m4a_probe.py, tests/unit/scenes.test.ts and tests/e2e/scenes.spec.ts. Updated shell tests in both suites, README.md and docs/dev-environment.md. Fixture generation and merging are restricted to the disposable probe. The shipped scene browser issues no metadata writes.

### Evidence and limitations

CachyOS x86_64, Ryzen 7 5825U, Python 3.12.15, Node 24.18.0, Playwright Chromium headless shell 160, Stash v0.32.1 297623e8a. Used the local PATH and browser export above. Dev commands used .venv/bin and node_modules/.bin.

- Initial jsdom runs lacked ResizeObserver. Added the same test stub as the taxonomy suite. The first Playwright run timed out matching the inspector switch with an exact name that omitted its arrow. Corrected the locator. Review screenshots showed the theme masking list content behind the overlay and adding card borders. Strengthened the relevant scoped selectors.
- `npm run check` returned zero errors and warnings. `npm test` passed 114/114. `tsc --noEmit`, `tsc -p tsconfig.core.json`, `ruff check --no-cache m4a_probe.py`, `mypy --cache-dir .dev/tmp/check m4a_probe.py`, `python -m unittest -q` (11) and `python scripts/validate_handover.py` (three groups) passed.
- `smx-dev deploy` and `python -m m4_probe` passed, including taxonomy write, restart and restore. Browser review in .dev/run/m4a-review covered 1920×1080 (five columns), 1440×900 (list, preview overlay and player) and 375×812 (single column, list, missing artwork and player). Prefix checks simulated /lab/ without a proxy. Windows was not rerun.
- Final `smx-dev test` passed 11 applicable browser cases (6 playground including light theme, 3 enabled, 1 disabled, 1 authenticated). `python -m m4a_probe` passed its authenticated journey. Each mode skips unrelated tests. Combined native tag, performer and text filters returned four ordered scenes across two pages. Verified empty and last pages, keyboard preview and cleanup, play/pause/seek, list and detail refresh, history, scroll and focus, missing images, failed previews, inaccessible stream and retry. No stream request before details and no browser mutation observed. Temporary lab removed. `smx-dev status` reported stopped.
- Initial authenticated list baseline for M12A, nine synthetic scenes at 1920×1080 with Playwright routing. Chromium Resource Timing reported two GraphQL requests (version and page) transferring 3,865 bytes over 19 ms and nine covers transferring 7,954 bytes over 12 ms. Each interval spans the first request start to last response end in its group. Single local observation, excluding application load.
- Ran `npm run build` and `npm run build:playground` twice each. SHA-256 matched across all twelve outputs. Both matched the tested inventories after accounting for the helper interpreter in the deployed manifest. Rollup flagged Zod annotations and the bundle size warning. `git diff --check` passed.

**Open acceptance limitation** — v0.32.1 provides a scene stream for the primary file. Checked the pinned GraphQL schema and official internal/api/routes_scene.go and internal/manager SceneServer.StreamSceneDirect implementation. No source was copied. The merged fixture had primary empty.mp4 (ID 3) and secondary ambiguous.mp4 (ID 1). Both the unqualified stream and a request with file_id=1 served the exact bytes of empty.mp4. Only the primary is playable. Selecting another file shows its metadata and an explanation, with no player. Updating primary_file_id would write native metadata. No such workaround was implemented.

Stop for M4A review. Suggested next prompt — “Review M4A and decide whether to accept primary-file playback on Stash v0.32.1 or defer acceptance pending a supported read-only alternate-file stream.” No M5 authorization.

### M4A review follow-up · direct scene navigation

Per user feedback, grid and list activation now opens details with the existing player. The optional Inspect on click checkbox beside Inspector is kept in list history. The inspector retains metadata and Open details. Removed preview playback, its GraphQL fields and preview generation in the disposable probe. Updated Browser.svelte, Media.svelte, shared Toolbar.svelte, the scene adapter and generated operations, m4a_probe.py, tests/e2e/scenes.spec.ts, README and the design, UI, acceptance and development docs.

The initial process record disappeared before the status check. The CLI reported stopped and the attempted live schema check failed with a missing PID file. Regenerated via tests/m1/schema.mjs generate in an isolated lab instead. On the same Linux setup, smx-dev deploy and python -m m4a_probe passed at all three widths, including direct navigation, optional keyboard inspection with no preview or stream request, return state, playback and recovery. Reviewed the metadata-only inspector screenshot. npm run check, npm test (114), both tsc checks, Ruff and mypy on m4a_probe.py and git diff --check passed. The full shell suite was not repeated for this follow-up. Started the approved dev instance and verified smx-dev status on 127.0.0.1:9998. No reseed of the user's library. Remain at M4A review.

## 2026-12-19 · M5 scene detail and characters review

Committed the approved M4A work as `db41c3f`. Updated ROADMAP.md to mark that gate approved, including the requested metadata-only inspector. The referenced dev/ docs are under docs/ in this checkout. Used docs/ui.md, acceptance.md, design-system.md, data-model.md, persistence.md and synchronization.md. M5 remains uncommitted. No M5A routes, cross-scene gallery or later editors were added.

### Scope and decisions

- Added src/core/sceneEdit.ts and extended core/sync.ts, adapters/stash/{probe.graphql,generated.ts,probe.ts,sync.ts,sceneEdit.ts}. Regenerated operations from guarded v0.32.1 introspection. The schema hash remained unchanged. A live synthetic probe confirmed native text updates and clearing nullable dates and ratings. The editable native fields are title, director, code, date, rating, description and organized status. Flat native tags stay visible and preserved. M3 combines changed native fields, partial scene document and necessary performer links in a reviewed update. Existing assignment definitions are resolved through explicit M4 mappings. Unknown formats, invalid references, missing links and conflicts block unsafe writes.
- Updated src/ui/Shell.svelte and scenes/{Scenes,Detail,Media,Choices}.svelte. Added scenes/{Editor,Characters,References}.svelte. One primary-file player stays mounted across panel switches. Local identities, default appearances, additional variants, disjoint intervals, performer search, image and timestamp references use one draft. Removal review lists dependent records and blocks dangling assignments and reviews. Contextual metadata, relationships and soundtrack stay inactive.
- Reused the helper's immutable PNG store and M4 normalization. On the first extended save an empty registry receives an instance UUID. Images are verified before the scene mutation. No browser storage is authoritative. See the M5 notes in README.md and docs/{dev-environment,persistence,ui}.md.
- Added m5_probe.py, tests/unit/scene-edit.test.ts and tests/e2e/characters.spec.ts. Updated tests/unit/scenes.test.ts and tests/e2e/shell.spec.ts. Fixture writes occurred only in disposable marked labs. No production access, user library seeding or media edits.

### Verification and corrections

CachyOS x86_64, local Python 3.12.15, Node 24.18.0, Playwright Chromium headless shell and official Stash v0.32.1 297623e8a. Used the documented local environment exports, .venv/bin and node_modules/.bin.

- The first native-only unit save exposed key order differences in the M3 fingerprint. Both read and proposed metadata now use the same validated schema. Fixed TypeScript union narrowing, DOM element typing and one reactive binding warning. Final `npm run check` had zero errors and warnings, `npm test` passed 118/118. `tsc --noEmit`, `tsc -p tsconfig.core.json`, `ruff check --no-cache m5_probe.py`, `mypy --cache-dir .dev/tmp/check m5_probe.py`, `python -m unittest -q` (11) and `python scripts/validate_handover.py` (three groups) passed.
- `smx-dev deploy` and `python -m m5_probe` passed all five applicable browser stages. Checked two distinct unknowns, three appearances, one existing performer linked without creating another, unchanged local IDs, notes, intervals, prior assignment and review state, legacy native links and a sentinel custom field. Verified the same player and position, blocked invalid intervals and dependent removals, cancellation, capture failure with timestamp fallback, simulated helper failure with intact draft, draft PNG equality after save, restored SHA-256, authenticated 320×180 decode, unauthenticated denial and byte-identical native cover. Restart and stopped backup restore passed. Deleted performer was flagged without modifying the document.
- The first concurrency test raced the review read. The editor rejected the stale snapshot before Save appeared. The test now waits for review, then simulates a Classic edit and verifies the final guard blocks the write, keeps the draft and preserves the outside change. A separate native-only save passed.
- Ran the guarded shell deployment, gallery checks and browser_modes inside fresh sandbox copies to isolate the normal development library. All 11 applicable checks passed (6 playground with light scheme, 3 normal with simulated prefix, disabled and authenticated). Unrelated cases were skipped per mode. Reviewed synthetic screenshots in .dev/run/m5-review at 1920×1080, 1440×900 and 375×812. Verified working performer image, responsive layout and no horizontal overflow.
- One combined regression command ended with status 143 after the M3 lab finished. Reran `python -m m3_probe`, `python -m m4a_probe` and `python -m m4_probe` in shorter runs. All passed, including original playback, preservation, recovery and restore checks. Ran `npm run build` and `npm run build:playground` twice each. All twelve SHA-256 values reproduced and matched the tested plugin inventories after accounting for the helper interpreter. Rollup still warns about Zod annotations and bundle size. `git diff --check` passed.
- The initial dev process marker was gone before lab execution. After testing, ran `smx-dev start` and `smx-dev status` to restore the requested running state. Verified the ordinary guarded instance and paths on 127.0.0.1:9998.

### Limits and gate

One editing tab per scene. No server compare-and-swap or cross-store transaction. Failed saves can leave an initialized registry or unused immutable frame. Editing uses the primary file and requires intact associations. A missing performer or unresolved assignment requires reconciliation before editing. Browser codec and capture support vary. Windows was not rerun.

Stop for M5 review. Suggested next prompt after approval only — “Commit M5.” Do not proceed to M5A without separate authorization.

### M5 review follow-up · native performer and local character links

Updated src/ui/scenes/{Editor,Metadata,Characters}.svelte with Overview portraits, per-performer Add as character and per-character repair actions. Changed src/adapters/stash/{scenes,sceneEdit,probe,generated}.ts and probe.graphql to check exact performer IDs and submit explicit M3 restore or accept-removal decisions. In src/core/sync.ts, historical IDs allow validation of the original document during removal or replacement. The draft must still resolve every retained reference. No implicit character creation, performer creation or name matching. Removal still checks dependencies. Updated docs/ui.md and docs/dev-environment.md.

On the same CachyOS lab, regenerated types via tests/m1/schema.mjs generate against the verified Stash schema. npm run check, npm test (119), both tsc checks, Ruff and mypy on m5_probe.py passed. Added offline coverage in tests/unit/sync.test.ts and extended m5_probe.py and tests/e2e/characters.spec.ts. After guarded stop and deploy, python -m m5_probe passed all eight applicable stages, including portrait decoding, adding the unrepresented performer, re-linking after a native scene update, deleting an unreferenced local character after performer deletion, blocking removal with dependencies and replacing a deleted performer while retaining local IDs and assignments. Reviewed 1920-performers.png and 375-repair.png in .dev/run/m5-review. The synthetic lab was removed and the ordinary server restarted at 127.0.0.1:9998 without reseeding. Remain at M5 review.

### 2026-12-20 · Scene detail visual review

Local main and origin/main both pointed to M5 (1ac6a7b). Applied docs/ui-reference/DESIGN-BRIEF.md and 07-scene-detail-1920.png to the existing detail route. Left the supplied untracked references intact. No M5A browser, later panels, fixture art, new API calls for catalog mappings or persistence changes.

- src/ui/scenes/{Detail,Editor,Metadata}.svelte now place the title, file context and native scene tags beneath the player. The header offers Edit scene. Overview opens for scenes without characters. Populated scenes open on Characters. The right panel stacks below playback on small screens.
- src/ui/scenes/Characters.svelte uses selectable portrait cards and shows the selected character's appearances, notes and references. Performer art falls back to a saved frame or a numbered placeholder. Editing still exposes all draft records.
- tests/e2e/characters.spec.ts checks keyboard portrait selection, character isolation and the layout at 1920×1080, 1440×900 and 375×812. Reviewed .dev/run/m5-review/{1920,1440,375}-detail.png with synthetic color fields and two characters. Adjusted the narrow panel controls to fit two rows.

CachyOS Linux x64, repository Node 24.18.0, local Python 3.12 environment, Stash v0.32.1 and Playwright Chromium. The sandbox denied the initial status check. Guarded local execution confirmed the instance was stopped. Fixed initial Svelte diagnostics for null narrowing inside the player snippet and declaration order. The first M5 restart test expected Overview on reload. Updated it to open Overview before editing the title and to locate identity details on the portrait cards.

- npm run check reported zero errors and warnings. Both node_modules/.bin/tsc --noEmit -p tsconfig.core.json and the equivalent tsconfig.json check passed. npm test passed 119 tests in 11 files.
- smx-dev deploy built the local plugin with Vite warnings about Zod annotations and the bundle size. python -m m5_probe passed all eight applicable stages on rerun, including restart, conflict recovery and restore. python -m m4a_probe passed playback and navigation. Each invocation skips unrelated Playwright modes.
- smx-dev test passed the applicable playground (6), normal (3), disabled (1) and authenticated (1) tests. smx-dev status confirmed Stopped afterward. git diff --check passed. Windows and a separate light-theme scene capture were not exercised.

Stop for visual review. Confirm the intended M5A baseline before any integration with the independent character gallery.

### M5 approval
User approved the adjustment and confirmed M5A is next. Committed docs/ui-reference separately as 5f19366. Updated ROADMAP.md to mark M5 complete and link the visual guidance. M5A is the only next gate authorized.

## 2026-12-20 · M5A character browser review

### Scope and decisions

The approved M5 adjustment and roadmap are in 807fc5e, following the reference commit 5f19366. Read ROADMAP.md, README.md, docs/{acceptance,ui,design-system,progress}.md and docs/ui-reference/{README,DESIGN-BRIEF}.md. Used 02-characters-1920.png for the portrait layout.

- src/core/characters.ts derives identities and appearance rows per scene. It rejects duplicate local IDs and orphan variants. The same performer or matching local IDs in different scenes never merge rows. The unknown filter uses explicit identity status. Missing performer links remain visible for repair.
- src/adapters/stash/{characters,probe,generated,sceneEdit,scenes}.ts and probe.graphql add version-checked CharacterPage reads, registry and scene/file checks and validated results. Read 40 scenes at a time in ID order, stop at the reported count, cancel obsolete requests and reject inconsistent pagination. List invalid documents separately. Search, filters and display pages use the derived collection. No new store or authoritative browser data.
- src/plugin/routes.ts, src/ui/Shell.svelte, src/ui/characters/{Gallery,Portrait,Detail,Identify}.svelte and gallery.ts implement the two galleries, scoped detail routes, inspection, selection, return state and reviewed identification. Reuse M5 beginEdit, linkPerformer, review and verified save. src/ui/scenes/{Characters,References}.svelte link back to the selected identity and show timestamps without a player. src/ui/shared/Card.svelte keeps portraits flush and makes clipped metadata available on hover.
- README.md and docs/dev-environment.md describe use and local checks. Added tests/unit/characters.test.ts, tests/e2e/gallery.spec.ts, m5a_probe.py and tests/m5a/portraits.mjs. Updated tests/e2e/shell.spec.ts for live sections, light scheme and a simulated prefix. The lab rasterizes fictional reference portraits offline for temporary synthetic fixtures only.

### Verification

CachyOS Linux x64, Stash v0.32.1 (297623e8a), Python 3.12 in .venv, Node 24.18.0, Playwright Chromium. Used the guarded local instance on 127.0.0.1:9998 and disposable labs under .dev. Regenerated the adapter with node tests/m1/schema.mjs generate using live introspection in a temporary lab. The probe checked the pinned schema again.

The first npm run check reported an overly narrow scene title parameter and a nonreactive grid reference. Fixed both. The first gallery screenshots showed extra control borders and clipped counts. Updated character cards, put the count first and waited for image loading before capture. The first review screenshot captured a pending check, so the test now waits for Save changes.

- ruff check m5a_probe.py and mypy m5a_probe.py passed. smx-dev deploy built the plugin locally with the existing Zod annotation and bundle size warnings.
- python -m m5_probe passed all eight M5 stages. smx-dev test passed playground (6), normal (3), disabled (1) and authenticated (1) checks including the simulated prefix and light theme. Each Playwright mode skips unrelated tests.
- A subsequent permission-handling change missed a catch parameter in Detail.svelte. Fixed it and added a simulated 403 and retry for both the detail and gallery. Final npm run check reported zero errors and warnings. Both node_modules/.bin/tsc -p tsconfig.core.json and node_modules/.bin/tsc -p tsconfig.json passed. npm test passed 124 tests across 12 files, including a simulated 41-scene scan and repeated-page rejection. git diff --check passed.
- Final python -m m5a_probe passed creation, identification and restart. Checked 16 characters, 18 appearances, 15 unknowns falling to 14, duplicate local IDs, one shared performer, retained variants, missing artwork, keyboard selection, page two focus restoration, cancel, reviewed save and source scene round trip. Reviewed .dev/run/m5a-review/{1920,1440,375}-gallery.png and the 1440 variant and review captures. Seven columns at 1920, five at 1440, one at 375 with no horizontal overflow. smx-dev status returned Stopped.

### Limits and gate

Every gallery visit scans the library in sequential pages. Memory and total transfer scale with the library. Concurrent metadata changes across pages may require a refresh. M5 single-tab and write-conflict limitations remain. Windows and large-library timings were not tested. No production access. M5A is uncommitted for review. Suggested next prompt after approval only — “Commit M5A.” Stop before M6.

### M5A review follow-up · native scene tags and URLs

Limited the requested scene editor extension to native tags and URLs. In src/ui/scenes/{Editor,SceneTags}.svelte the Overview draft supports an accessible tag search dropdown, staged addition, removal and undo, and editable URL rows. The saved summary stays unchanged until verification. Updated README.md, docs/ui.md and docs/dev-environment.md.

- src/core/{sceneEdit,sync}.ts and src/adapters/stash/{sceneEdit,sync}.ts use existing direct projection owners without an assignment ID for simple native links. This works with unmapped tags. Scope comes from explicit instance tag extensions with a signature satisfiable by the scene alone without intervals. Read the taxonomy in bounded pages on demand and check selected definitions again on review and save. No name matching for writes. Preserve legacy and shared links, require an explicit removal for direct links and surface external removals. No contextual editing.
- Added URLs to Sync and SceneDetail in src/adapters/stash/probe.graphql. Regenerated generated.ts with node tests/m1/schema.mjs generate from guarded Stash v0.32.1 introspection. Compare URL arrays by value, send only changed fields, reject duplicate or unsafe new links and verify the resulting snapshot.
- Extended tests/unit/{scene-edit,scenes}.test.ts, tests/e2e/characters.spec.ts and m5_probe.py. The first run exposed an outdated restore assertion comparing the backup against the later untagged document. Compare the restored fields, tags and URLs against the pre-removal snapshot now. Fixed a nonreactive element warning and scrolled the open dropdown into view on narrow layouts. Reviewed .dev/run/m5-review/{1920,1440,375}-tags.png and asserted the dropdown option is visible at each size.
- Same CachyOS lab and versions as M5A. npm run check reported zero errors and warnings. npm test passed 127 tests in 12 files. Both project and core tsc checks, ruff check m5_probe.py, mypy m5_probe.py and git diff --check passed. smx-dev deploy built the local release. python -m m5_probe passed all ten applicable stages including a scene tag with no catalog key, preservation of an original tag, two URLs, rejected unsafe input, character editing, restart, removal, empty URL list and restore. python -m m3_probe passed stale write, rollback, recovery and drift checks.
- python -m m5a_probe passed the gallery, identification and restart regression. smx-dev status confirmed Stopped. Windows was not rerun. Stay at M5A review with changes uncommitted. No M6 work.

### 2026-12-20 · M5A approval

The user approved M5A including the native tag and URL follow-up. Updated README.md, ROADMAP.md and docs/acceptance.md to reflect the accepted scope. Reviewed git status, the pending files and git diff --check. The verification results above apply to the approved implementation. Only documentation changed during closeout. M6 awaits separate authorization.

## 2026-12-20 · M6 contextual assignments review

### Decisions and files

- Added src/core/facts.ts for typed participant choices, scene defaults, assignment summaries and per-subject views. Reused the M2 validator, canonical slots, timing and perspective templates. A new manually added fact has a UUID and a pinned definition revision. Repeated events keep separate IDs. Inverse links address the original fact.
- Updated src/ui/scenes/{Scenes,Detail,Editor}.svelte, added Facts.svelte and linked src/ui/characters/Detail.svelte. Assignments accepts scene, character, appearance and scene performer choices. Relationships shows groups and multiple roles. The assignment fragment focuses the saved fact. Character views include their appearances, while appearance views match just the selected appearance. Edits share the existing scene draft and confirmation flow.
- Updated src/adapters/stash/sceneEdit.ts and src/core/sync.ts. The picker uses explicit instance mappings and reviewed signature revisions. Validate the full draft before preview, recheck native links and definitions before writing and verify after save. Direct and contextual owners can now be staged together. Keep shared and external links. Removing a last local owner preserves the native tag as external unless the user chooses removal in review.
- Added m6_probe.py, tests/e2e/assignments.spec.ts and tests/unit/facts.test.ts. Updated tests/unit/sync.test.ts, tests/e2e/{characters,shell}.spec.ts and docs/dev-environment.md. Fixture-only names use synthetic mappings in a temporary marked lab. The 177 catalog entries and SVGs remain unchanged.

### Verification

CachyOS Linux x64, local Python 3.12.15, Node 24.18.0, Playwright Chromium, official Stash v0.32.1 at 127.0.0.1:9998. Used .dev/node/bin on PATH and PLAYWRIGHT_BROWSERS_PATH under .dev/browsers. The sandbox denied the first smx-dev status socket check. The approved local CLI check outside the sandbox confirmed Stopped. All Python commands below ran through uv run --locked.

- npm test passed 131 tests across 13 files. npm run check reported zero errors and warnings. node_modules/.bin/tsc -p tsconfig.core.json and node_modules/.bin/tsc -p tsconfig.json passed. ruff check m6_probe.py and mypy m6_probe.py passed. git diff --check passed.
- smx-dev deploy built the release in .dev, with the existing Zod annotation and large bundle warnings. python -m m5_probe passed all ten applicable stages including restart and restore. python -m m5a_probe passed all three gallery stages. The first smx-dev test run failed the old light-theme assertion that Relationships was disabled. Updated the obsolete M5 expectations and reran successfully.
- python -m m6_probe verified two wearers, one-person and duplicate fight rejection, opposing role rejection, ordered reordering and canonical unordered participants, a scene target, two repeated Defeat events, inverse edits, invalid overlap and out-of-file timing, two adjacent disjoint ranges, reload and restart. Read back seven distinct facts before removal. Removing one event left the other as the sole Defeat owner. Reviewed last-link removal for Glasses and cancelled, leaving both wearers and the native link intact. Verified character and appearance links, keyboard entry, focus and browser history.
- Reviewed .dev/run/m6-review/{1920,1440,375}.png at 1920×1080, 1440×900 and 375×812. No horizontal overflow. Desktop captures show the existing player loading synthetic media. The editor keeps role controls and timing fields within the available width.
- Final python -m m6_probe passed all three stages including the assignment deep link under a simulated /lab prefix, active Scenes navigation and Classic Stash return. Final smx-dev test passed playground (6), normal (3), disabled (1) and authenticated (1), including light scheme navigation. Each mode skips unrelated tests. smx-dev status confirmed Stopped.

### Limits and gate

Scene edit sessions read the taxonomy in bounded pages and verify all mapped definitions. Total work scales with the tag library, and concurrent mapped definition changes can invalidate review. Keep one editing tab per scene under M3's existing concurrency limits. Large libraries, Windows and a real reverse proxy were not tested. No production access or deployment. Reviewed the Git diff and new files. M6 is uncommitted pending review. Suggested next prompt after approval only — “Commit M6.” Stop before M7.

### M6 review follow-up · Relationships

- Merged both panels in src/ui/scenes/{Editor,Facts}.svelte into Relationships and updated src/ui/characters/Detail.svelte, docs/ui.md and docs/dev-environment.md. Existing assignment URLs remain valid. Multi-capacity roles now keep all eligible choices visible with checkboxes and a count. Roles allowing duplicates use repeatable Add controls. Ordered groups retain Move up.
- In src/adapters/stash/sceneEdit.ts and src/core/facts.ts, accept every instance-validated tag extension with signatures. New relationship keys use the native tag ID within the scene's instance. Preserve legacy SVG keys using the prior projection, falling back to an explicit mapping for unresolved legacy references. A legacy draft with neither an owner nor a mapping cannot be linked safely. No name matching or automatic migration.
- Updated tests/unit/facts.test.ts, tests/e2e/{assignments,shell}.spec.ts and m6_probe.py. Same isolated Linux environment as above. npm run check reported zero errors and warnings. Both TypeScript checks, npm test (132 tests, 13 files), uv run --locked ruff check m6_probe.py, uv run --locked mypy m6_probe.py and git diff --check passed.
- uv run --locked smx-dev deploy and uv run --locked python -m m6_probe passed. Verified unmapped Glasses and Defeat, a mapped Fighting tag using its native identity, two characters in one unlimited slot, two characters in one ordered slot capped at two, deselection and reselection, reload, restart, inverse editing and ownership after removal. Reviewed .dev/run/m6-review/group.png at 375×812 with two participants checked. The probe also checked horizontal overflow at both desktop sizes and 375px.
- uv run --locked smx-dev test passed playground (6), normal (3), disabled (1) and authenticated (1). smx-dev status returned Stopped. No new failures. Await M6 review with changes uncommitted. Suggested prompt after approval only — “Commit M6.”

### M6 approval

The user approved M6 including the Relationships follow-up. Moved M6 into the completed sequence in ROADMAP.md and aligned README.md and docs/acceptance.md. Reviewed git status, the staged changes and git diff --cached --check. Only documentation changed after the verification recorded above. M7 awaits separate authorization.

## 2026-12-20 · Generated covers before M7

- Requested visual follow-up only. Added src/ui/shared/{covers.ts,Cover.svelte} for deterministic local SVG illustrations. The generator uses the record kind and stable ID, including scene scope for characters and appearances. Only fixed paths, colors and generated numbers enter the SVG. No metadata interpolation, external requests for generated art, persistent caches, new dependencies or writes to Stash. The illustrations follow docs/ui-reference without bundling the fixture collection or changing the catalog.
- Updated docs/design-system.md and src/ui/taxonomy/{Browser,Picture,Taxonomy}.svelte for square tag emblems. src/ui/characters/Portrait.svelte and src/ui/scenes/{Characters,Editor}.svelte share portrait handling for saved and staged frames, performer artwork and missing images. The original reference controls continue to report missing assets.
- Probed seeded records in a disposable v0.32.1 lab using uv run --locked python with m1_probe.sandbox and running. Both missing scene screenshots returned HTTP 200 with a 733-byte SVG. Tag and performer image URLs carried default=true. Updated src/adapters/stash/scenes.ts and src/ui/scenes/{Browser,Detail,Media}.svelte with poster.ts. Load validated same-origin raster screenshots near the viewport, revoke object URLs on teardown, and use the same generated landscape for missing images in the grid and player. Unsupported screenshot MIME types, including SVG, and failed or denied screenshot loads show the generated cover. Stream errors remain explicit.
- Updated tests/unit/{characters,covers}.test.ts and tests/e2e/{gallery,scenes,taxonomy}.spec.ts. The initial Svelte check and two test suites failed to compile because of an extra brace in Browser.svelte. Fixed it. The sandbox blocked the standalone Chromium preview. The approved offline run rendered .dev/run/cover-preview.png. Reviewed the examples and improved variation for adjacent IDs.
- CachyOS Linux x64, Node 24.18.0, Python 3.12.15, Playwright Chromium and official Stash v0.32.1. Final npm run check reported zero errors and warnings. Both node_modules/.bin/tsc -p tsconfig.core.json and node_modules/.bin/tsc -p tsconfig.json passed. npm test passed 137 tests in 14 files. git diff --check passed.
- Final uv run --locked smx-dev deploy built the local release. Using uv run --locked python -m with m4_probe (3), m4a_probe (1), m5_probe (10) and m5a_probe (3) passed all applicable stages. uv run --locked smx-dev test passed 11 shell checks across playground, normal, disabled and authenticated modes. Each mode skips unrelated tests. Confirmed real image precedence, HTTP 200 SVG and 404 fallbacks, matching scene card and player artwork, and retained reference errors. Reviewed plugin captures under .dev/run/{m4,m4a,m5,m5a}-review at 1920, 1440 and 375 pixels. smx-dev status returned Stopped.
- Windows and real reverse proxies were not tested. No production access. The changes are uncommitted pending visual review. Suggested next prompt after approval only — “Commit the generated covers.” M7 remains untouched.

## 2026-12-20 · M7 offline rules engine pending review

- Added src/core/rules/config.ts, evaluate.ts and resolve.ts, tests/unit/rules.test.ts and the M7 contract in docs/rules-and-questionnaires.md. Existing fixture profiles and catalog are unchanged. Reused the M2 validated scene and typed role references. Conditions use three-valued logic, scoped variables and count ranges. Roster review closes the character list. Unknown visibility requests prerequisite review. Hidden reviews survive, hard conflicts block, soft overrides are explicit and derivations only propose changes. Cycle detection uses conservative tag-level dependencies.
- CachyOS Linux x64, Node 24.18.0, npm 11.16.0 from .dev/node/bin (added to PATH because node was absent from the default shell). Target remains official Stash v0.32.1. M7 is offline only. No UI, deployment, persistence, browser, Stash integration or Windows run. No separate lint script is defined. M8 has not started.
- Initial core tsc flagged a union narrowing error in cardinality limits. Fixed by checking the cardinality discriminator. The expanded category test initially inferred never[] from empty fixture links. Typed the fixture mapping as RuleCategory[]. npm test -- tests/unit/rules.test.ts passed 10 initial and then 14 expanded tests. Final node_modules/.bin/tsc -p tsconfig.core.json and node_modules/.bin/tsc -p tsconfig.json passed. npm run check reported zero errors and warnings. npm test passed 151 tests in 15 files. npm run build succeeded twice. sha256sum -c .dev/run/m7.sha256 verified all six build outputs matched. Vite warned about removed Zod annotations and a chunk over 500 kB. The offline engine has no UI import.
- Reviewed changes and whitespace with git diff --check and git diff --no-index --check for new files. No commit. Stop at M7 for review. Suggested next prompt after approval only — “Commit M7.”

### M7 approval

The user approved M7 and requested a commit before M8. Updated ROADMAP.md, README.md and docs/acceptance.md. Reviewed git status, git diff --cached --stat and git diff --cached --check. Only documentation changed after M7 verification.

## 2026-12-20 · M8 guided and free-form editing pending review

M7 was approved and committed as 5cc32b8 before M8 began. M8 stays separate for review.

- Added src/core/questionnaire.ts and extended src/core/sceneEdit.ts. Versioned Quick and Detailed profiles use M7 conditions and current instance definitions. Both share canonical review IDs and a typed entity context. No imported catalog, guessed mappings or new store. Confirmed single-subject selections follow valid changes of role in either mode. Explicit none is separate from skipping. Hidden reviews survive, conflicting negatives block both profiles and the review diff includes answer changes.
- Updated src/plugin/routes.ts, src/ui/Shell.svelte, src/ui/shared/Breadcrumbs.svelte and src/ui/scenes/{Scenes,Browser,Detail,Editor,Guidance}.svelte. Reused the scene gallery, Graphite components, artwork, player, character and role controls. The guided, edit and review routes keep one edit session. The source results entry survives mode changes. Pause and export use src/adapters/stash/draft.ts. Updated src/adapters/stash/sceneEdit.ts to expose artwork and fingerprint the baseline. Recovery is tab-local and checked against the scene, file, instance, original snapshot and profile. A compatible prior profile requires explicit migration. Server writes still need a fresh M3 preview, explicit save and verification.
- Added tests/unit/questionnaire.test.ts, tests/e2e/guidance.spec.ts and m8_probe.py. Updated tests/e2e/shell.spec.ts, README.md, docs/dev-environment.md and docs/rules-and-questionnaires.md. The disposable lab reuses synthetic M5 setup. Cancellation compares native data before and after. The save test intercepts the first SceneWrite with HTTP 503, reviews again and checks exactly one successful update and one document revision. A fresh browser reads the saved role after server restart.
- CachyOS Linux x64, Node 24.18.0, npm 11.16.0, Python 3.12.15, Playwright Chromium and official Stash v0.32.1. Set PATH to include .dev/node/bin and PLAYWRIGHT_BROWSERS_PATH to .dev/browsers. The sandbox denied a uv cache lock. The guarded commands ran with approved access. The first browser attempt could not locate Chromium until the documented browser path was exported. No production access or deployment.
- Corrections during development included a Svelte non-reactive heading binding, missing test session fields, a TypeScript syntax error, a possibly undefined Playwright skip predicate and a missing recovery test field. The first cancellation test left a Retry button after discarding because the navigation guard fired a second time. M6 then caught loss of the selected deep-linked assignment on edit. Cleared the guard before navigation and kept assignment context on entry. Regressions passed after fixes.
- Final node_modules/.bin/tsc -p tsconfig.core.json and node_modules/.bin/tsc -p tsconfig.json passed. npm run check reported zero errors and warnings. npm test passed 160 tests across 16 files, including nine new questionnaire tests. No separate lint script is defined.
- uv run --locked smx-dev deploy and uv run --locked python -m m8_probe passed. The three M8 journeys cover cancellation, no characters, hidden answers, keyboard navigation, role correction, skip, Back/Forward, recovery, failed save and restart. Verified original result focus and the simulated /lab prefix. Reviewed .dev/run/m8-review/{1920,1440,375}.png at 1920×1080, 1440×900 and 375×812. No document overflow. The narrow question selector abbreviates long labels and the full context wraps below the heading. The desktop captures show the synthetic player loading.
- Ran uv run --locked python -m with m6_probe (M5 setup and two assignment stages) and m5_probe (ten stages including restart and restore). Both passed before the final return-navigation and migration adjustments. Reran m8_probe and ran m4a_probe (one authenticated scene journey) and m5a_probe (three stages) after those adjustments. All passed. Unrelated Playwright tests skip in each mode.
- The combined final command exited 143 during the normal shell run after M8, M4A, M5A and playground completed. Verified the surviving development process and its paths with uv run --locked smx-dev status and confirmed the worker had exited. uv run --locked smx-dev stop stopped only the owned process. Reran uv run --locked smx-dev test successfully with playground (6), normal (3), disabled (1) and authenticated (1). Final uv run --locked smx-dev status returned Stopped.
- npm run build succeeded twice. Compared sorted file lists and SHA-256 digests, then ran sha256sum -c .dev/run/m8-first.sha256. All six files matched. Vite reported the existing Zod annotation and large-chunk warnings. Reviewed git diff, git status --short and new files. git diff --check and git diff --no-index --check on new files reported no whitespace issues.
- Limits for review — Recovery requires the same tab and a cacheable draft. Closing it, invalid fields or storage limits can lose unsaved changes. Profile migration was tested offline using a synthetic prior revision. The built-in profiles use the library's configured scopes. The online authoring UI and soundtrack remain deferred. No Windows, physical touch device, screen reader or real reverse proxy testing. M8 is uncommitted pending approval. Suggested next prompt after approval only — “Approve and commit M8.” M9 has not started.

### M8 review follow-up · roster and step navigation

- Confirmed that Quick, Detailed and the pair-visibility rule are defined in src/core/questionnaire.ts. The live signature choices still come from Stash. No profile, rule or storage changes in this follow-up.
- Updated src/ui/scenes/{Characters,Editor,Guidance}.svelte and added QuestionStrip.svelte. The guided roster uses native disclosure controls keyed by appearance ID. Existing, default and newly added appearances start closed. Opening or closing a row preserves field values. Other character views and free-form editing keep expanded fields. Replaced the question dropdown and continuous meter with numbered, scrollable segments. Checkmarks and accent lines signal reviews independently of the current selection. Uses Graphite tokens, chevrons, Left/Right and Home/End keys, one keyboard stop in the strip and reduced-motion preferences. Updated docs/dev-environment.md, tests/unit/questionnaire.test.ts and tests/e2e/{guidance,shell}.spec.ts.
- Same Linux environment and guarded v0.32.1 setup as above. The first focused test found that jsdom lacks ResizeObserver. Added a test stub matching the other scene tests. npm test -- tests/unit/questionnaire.test.ts passed all nine. Final node_modules/.bin/tsc -p tsconfig.core.json and node_modules/.bin/tsc -p tsconfig.json passed. npm run check reported zero errors and warnings. npm test passed 160 tests across 16 files.
- uv run --locked smx-dev deploy and uv run --locked python -m m8_probe passed twice. Inspected .dev/run/m8-review/{roster,1920,1440,375}.png. Changed narrow columns to show one whole step after the initial phone preview clipped adjacent steps. Rechecked centering after resizing, keyboard navigation, collapsed existing and new rows, label retention, cancellation, recovery and restart. Desktop shows up to three full steps. At 1440 long tile labels elide and the full active context appears below the question. No horizontal page overflow.
- uv run --locked smx-dev test passed playground (6), normal (3), disabled (1) and authenticated (1). uv run --locked smx-dev status returned Stopped. Two npm run build outputs had identical SHA-256 manifests for all six files, with the same Vite warnings. git diff --check and new-file whitespace checks reported no issues. Windows, assistive technology and physical touch devices remain untested. Changes await M8 review and are uncommitted. Suggested next prompt after approval only — “Approve and commit M8.”

### M8 approval

M8 complete, including collapsible roster appearances and the step carousel. Updated ROADMAP.md, README.md and docs/acceptance.md. Only documentation changed after verification. M9 is the next gate.
