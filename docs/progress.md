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
