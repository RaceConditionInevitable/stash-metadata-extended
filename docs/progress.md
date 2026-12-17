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
