# Disposable Stash development environment

## Isolation and fixtures

Use a trusted, exclusive checkout. The [CLI](../scripts/smx_dev.py) launches the official Stash v0.32.1 executable. uv manages Python 3.12 in `.venv` with `uv.lock`. Stash runs as a native process with access to local resources.

- Only `127.0.0.1:9998` is supported. Setup checks the pinned release digest, FFmpeg and ffprobe. Startup refuses an occupied port and verifies the listener, version and effective paths. The default instance has no login. Other accounts on the machine can reach it.
- Binaries, config, plugins, media, database, blobs, cache, generated data, logs and backups stay under `.dev/`. The CLI checks canonical paths, links and ownership and rebuilds config from an allowlist. It ignores inherited Stash variables and `dev.example.toml`, preserving local secrets and SMX settings. Keep personal files, plugins and scrapers out. A loopback proxy blocks the observed automatic release check but cannot guarantee network isolation.
- Shutdown checks PID, creation time, executable, arguments and active jobs. Leave foreign processes alone. Backups and resets require a verified stopped instance. Test newer Stash releases separately.
- Seed creates ten three-second synthetic clips with color cuts and sine tones, two tags and three fictional performers. Compare the mapping hashes after repeated runs. Stable filenames, native IDs and media digests live in `.dev/database/fixtures.json`. Reads are limited to 50 records per type. Ambiguous identities stop seeding. No catalog import or global Unknown performer is created.

On a running, seeded instance with SMX installed, `uv run --locked smx-dev seed-tags` adds 36 tags under three branches with three leaves each. It preserves scene assignments. Repeat runs verify IDs and definitions and stop on conflicts. The smaller base seed remains available for isolated probes.

| Branch | Leaves | Slots |
|---|---|---|
| Clothing | Outfits, Outerwear, Accessories | One appearance as wearer |
| Actions | Movement, Expressions, Interactions | One character, two distinct named roles or an unordered pair |
| Scene | Setting, Atmosphere, Editing | The scene itself |

Try **Glasses** on an appearance, **Running** on a character in Detailed, or **Montage** on a scene. Use the role editor for **Chasing** and **Holding Hands**. Timing is optional.

[Fixture scenarios](../fixtures/scenarios.json) cover empty and mixed rosters, appearances, directional and group relationships, multiple songs, legacy tags, external edits and duplicate names. Broader coverage targets include 20 clips, 12 performers, the 177-entry catalog, about 40 character tags, ten relationship definitions, eight songs, 12 recordings, about 25 categories and two profiles.

## Linux x64

Use a fresh Linux checkout on a trusted local filesystem with execution enabled. Keep the Windows and Linux environments separate. Install uv, Node.js 24 with npm, FFmpeg and ffprobe on PATH. The CLI uses Python 3.12 and verifies the official [Stash v0.32.1 Linux x64 binary](https://github.com/stashapp/stash/releases/download/v0.32.1/stash-linux) against the release SHA-256 pinned in `scripts/smx_dev.py`. Keep port 9998 free. Run from the repository root.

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

Setup downloads the verified Windows executable if absent and copies the two local media tools. Use the CLI exclusively. Do not edit the config or run competing clients during operations.

## Backup and recovery

Backups include the stopped database directory with WAL and sidecars, config including secrets, mapping, media and other data directories. Keep snapshots local. They exclude tools, runtime locks and earlier backups. Reset erases those data directories and keeps tools and snapshots. Restore replaces the same directories. Choose one command while stopped and substitute the ID printed by backup.

```powershell
uv --no-cache run --locked smx-dev reset --confirm RESET-SMX
uv --no-cache run --locked smx-dev reset --confirm RESET-SMX --restore YOUR_SNAPSHOT_ID
```

After restore run start, seed and stop and compare the mapping hash. If a port, owner or PID check fails, leave other processes alone. Inspect only .dev/logs/start.log and .dev/run/process.json locally. Never bypass verification or reset an uncertain instance. A stale PID needs manual review. Windows termination can leave SQLite recovery files. Preserve all of them.

Development Python files are in `scripts/`. The editable uv package retains the `smx-dev` entry point and existing `python -m m*_probe` commands. Run from the repository root. For static checks run after setup with Stash stopped.

```powershell
uv --no-cache run --locked ruff check --no-cache scripts
uv --no-cache run --locked mypy --cache-dir .dev/tmp/check -m smx_dev -m test_smx_dev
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

Open [Classic Stash](http://127.0.0.1:9998/), close the release dialog if present and choose **SMX** beside the brand, or use the [direct entry](http://127.0.0.1:9998/plugin/smx/assets/index.html). Dashboard is the default. Fragment routes survive refresh and bookmarks. The separate document isolates CSS and provides a Classic Stash exit even if mounting fails. The navbar selector and script path are version-specific.

`smx-dev deploy` builds into `.dev/run/build`, swaps verified files into `.dev/plugins/smx` and records the inventory in `.dev/config/smx-files.json`. Unknown plugins, changed files, links and scrapers block deployment. Deploy again after reset or restoring a pre-plugin snapshot.

For local edits run `uv --no-cache run --locked smx-dev watch` in a second terminal. It checks timestamps once per second and redeploys after changes. Refresh after deployment. Restart for manifest changes. Stop between builds with `uv --no-cache run --locked smx-dev stop`. Watch exits with that instance.

`smx-dev test` runs the playground, enabled, disabled and authenticated configurations with disposable browser profiles and restores the original config. Passwords pass through the process environment. Traces and video are disabled. The prefix test simulates `/lab/` in Playwright. No reverse proxy or frontend server runs.

## Running M1

With the release deployed and development instance stopped, run from the repository root. The probes use Node 24, the project interpreter and the platform browser described above.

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

With Stash stopped, run `uv --no-cache run --locked smx-dev playground` and then `uv --no-cache run --locked smx-dev start`. Open the [component gallery](http://127.0.0.1:9998/plugin/smx/assets/index.html#dev/components). Changes stay in memory until reload. Narrow preview constrains only the example area. Stop and deploy again to restore the release.

The playground uses `npm run build:playground` and `.dev/run/playground`. Deploy and watch use release builds. After initial deployment, `smx-dev test` verifies gallery markers in the playground and their exclusion from the release. Run Python safeguards separately with browser and Stash stopped.

### Graphite review

The playground starts with 36 synthetic scenes. Use the fixture selector in the header to change compositions. The real navigation links still address the existing shell, including **Settings**. Use Components for the original form, feedback, token samples and history examples. Use the header colour selector for a development-only whole-shell light preview on desktop; it never saves instance preferences. Widths, query controls, notes and staged changes belong to the current gallery session. The desktop rail toggle writes only the browser-local `smx.nav.expanded` override, while verified Settings preferences persist server-side.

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

Open a scene and select the primary file. **Edit scene** starts one draft across **Overview** and **Characters**. Use only one editing tab per scene. Edit the native fields, then switch panels without reloading the player. **Add unknown** creates a local occurrence with one default appearance. **Add from performer** selects the performer's existing occurrence or stages one if absent. **Identify** links an unknown in place or opens a merge review when that performer already appears in the scene. Use **Add appearance** for a new look of the same character.

In **Edit scene → Overview**, type in **Scene tags** and click a match or use the arrow keys and Enter. Escape closes the dropdown. Only existing tags with an explicit signature that accepts the scene alone without a required interval are eligible. Set up scopes in **All Tags**. A catalog mapping is optional. Native IDs distinguish tags with identical names. Tags added here can be removed with × and restored with Undo before save. Existing legacy links and tags with other owners stay protected. If Classic Stash removed a direct link, accept its removal explicitly or choose the eligible tag again to restore it.

Use **Add URL** for each HTTP or HTTPS address. Edit the existing rows or remove them to clear the URLs. Review tag and URL edits together with other scene changes. The player summary shows the saved tags until the save is verified.

Intervals use seconds on the primary file. Start is inclusive and end is exclusive. Ranges for one appearance cannot overlap. Pause on a frame and choose **Capture frame** under the intended character or appearance. Check the draft image before saving. **Add timestamp** records the current position or a typed value. If storage fails, choose **Keep timestamp only** to keep the position without the image.

**Review changes** shows the proposed edits and the native links that will be kept or added. **Back to editing** retains the draft. **Cancel edits** asks before discarding it. **Save changes** checks the current state again and verifies the result. If another client edited the scene, compare changes before reloading. An unresolved save may have reached Stash. Never blindly repeat it. Unsupported scene documents block editing. Resolve missing performer links before saving. A removal with assignment or review dependencies is blocked. Removing a local character keeps shared or external native performer links; when it removes the last local owner, review requires choosing **Remove last native link** or **Keep as external** before saving.

The scene roster distinguishes recorded occurrences from **Native only** links. Use **Add as character** or **Adopt all native performers** to stage occurrences with default appearances. Adoption preserves the independent native link and does not add contextual facts or answer questions. For an occurrence whose scene link was removed in Classic Stash, **Re-link performer** checks the original performer ID. If the performer record was deleted, choose a replacement, return the occurrence to unidentified, or review its removal. Dependencies can block removal. All fixes require review and save.

For the M5 checks, use the same local setup and browser environment as M4A. Stop the development instance and deploy the release. Run `uv --no-cache run --locked python -m m5_probe`. It creates a separate marked lab, including an explicit synthetic tag mapping and a test performer image. It exercises writes, image failures, restart, concurrent edits, a deleted fixture performer and stopped backup restoration. Review the synthetic screenshots in `.dev/run/m5-review/`. No edits to the usual development library are needed.

## M5A character galleries

From [Characters](http://127.0.0.1:9998/plugin/smx/assets/index.html#characters), select **Browse scene occurrences and appearances** or [Unknown Characters](http://127.0.0.1:9998/plugin/smx/assets/index.html#unknown-characters). Both scoped galleries can show occurrences or individual appearances. Search by label, variant, scene title, scene number with a leading # or linked performer name. The identity filter distinguishes unknowns from identified occurrences with missing native links. Select **Multiple appearances** to find occurrences with variants. Grid size, list view, sort, search, filters and page are kept in the current browser history entry.

Activate a card to open its details. Use the card's selection control for an inspector preview. Follow **Source scene** to see the selected occurrence in context. From the scene, **Open character details** opens the selected occurrence. **Return to results** goes back to the originating gallery. After identification, the occurrence drops out of Unknown Characters and remains in the scene occurrence collection. Occurrences of one global character can have separate notes, references and variants across scenes.

On an unknown character or appearance, choose **Identify** to open the source scene's editor. Pick an existing performer, review the change and explicitly save. Identification in place preserves the occurrence ID, scene label, local evidence, notes, references and review state. The display name and gender come from the native profile. A merge moves appearances into the existing occurrence, with a choice for conflicting reviews and corrections for invalid facts before saving.

Each gallery visit reads scene metadata sequentially in pages of 40 to derive local results. The total work grows with the library. Filtering and paging within the loaded results use the in-memory collection. Counts exclude invalid or mismatched documents, which are listed separately. Reload to see edits from other clients. Reads across pages have no transactional snapshot.

For the M5A checks use the M5 setup with the guarded development instance stopped and the release deployed. Run `uv --no-cache run --locked python -m m5a_probe`. It reuses the M5 creation test in a disposable lab, creates colliding local IDs across two scenes and rasterizes the fictional reference portraits only for that lab. Review the browser captures in `.dev/run/m5a-review/`. The release contains no reference artwork.

## M12A.4a global characters and verified links

1. Open **Characters** to see one card per native performer, including those without scenes. Open a profile to inspect its scene occurrences, native-only links and contextual assignments. **Edit global character** updates the native profile after review; scene data keeps its own IDs and evidence.
2. Try **Identify** on an unknown. If you create a new global character, first review and verify the native performer, then review and save its scene link. If the create response is lost, check the exact pending creation or select the existing performer. If the scene-link write cannot be verified, reload the scene and reconcile the existing performer from the tab's recovery draft.
3. Remove the last eligible source of a contextual tag. In **Review changes**, choose **Keep native scene tag** or **Remove native scene tag** for each affected tag before saving. Links with independent owners remain attached.

With the development instance stopped, deploy the release and run `uv --no-cache run --locked python -m m12a4a_probe`. The probe uses disposable Stash data and exercises roster adoption, merge validation, final links, queue advancement, uncertain creation and scene-link recovery, profile edits, native object import, restart and stopped restore. For light-theme visuals, deploy `smx-dev playground`, set `SMX_A4A_LIGHT=1` for the same probe, then redeploy the release. Captures are under `.dev/run/m12a4a-review/`.

## M6 contextual assignments

In **All Tags**, configure a signature on a synthetic tag. Every tag with a saved signature is available in **Relationships**. Catalog mappings are for music and soundtrack metadata and are optional for these tags.

1. Open a scene with two local characters. Choose **Edit scene → Relationships** and select a tag and signature. Add one assignment per fact. For a single wearer, choose an appearance. To record a second wearer, add another assignment.
2. For a role that accepts several characters, check each participant in the same assignment. The count shows the limit. Uncheck a name to free a place. Roles allowing duplicates have an **Add** button for each participant. Use **Move up** to reorder an ordered group. A perspective link from character or appearance details opens the same scene assignment.
3. Leave timing unknown when the time is uncertain. Use **Add range** for disjoint intervals in seconds on the primary file. Separate occurrences of a repeatable event have separate IDs, even with identical roles.
4. Choose **Review changes** and check the before and after values and native owners. When the last local owner disappears, the affected native link shows two required radio choices to the right of its change line: danger-coloured **Remove last native link** or success-coloured **Keep as external**. **Save changes** stays disabled until every affected link has a choice; keeping preserves an external owner, and shared links stay protected. Only **Save changes** writes the reviewed scene.

With the isolated server stopped and the release plugin built by `uv run --locked smx-dev deploy`, run `uv run --locked python -m m6_probe`. The probe uses a temporary marked lab with synthetic tags with and without catalog mappings. It checks the stored scene after a restart. Browser captures are under `.dev/run/m6-review/`.

## M8 guided and free-form editing

Open [Guided Tagger](http://127.0.0.1:9998/plugin/smx/assets/index.html#guided-tagger) in the isolated development instance. Choose **Quick** or **Detailed**, then choose a scene. **Guided tagging** on scene detail opens the same workflow. Keep one editing tab per scene.

1. Review the roster. Add local unknowns or choose performers explicitly. In the guided roster each appearance starts collapsed, including new ones. Open its row to edit labels, timing and frames. Use **Explicit none** to confirm an empty roster. An unanswered roster keeps applicability undecided.
2. Use **Mark answered**, **Unknown**, **N/A** or **Explicit none** to record a review. **Clear review** reopens it. **Back**, **Next** and **Skip** navigate without marking a question. Choose a numbered step or use the chevrons to move through the strip. A check marks a reviewed step and the outline marks your current position. With the strip focused, use Left, Right, Home or End. Open **Questions by context** to jump or check coverage. Progress counts reviewed applicable prompts, including unknown and N/A. A confirmed empty roster excludes the pair question.
3. Choose a tile to stage a single-subject assignment. Its label includes the native tag ID and signature. Configure eligible tag signatures in **All Tags**. Only explicit library definitions supply options. Existing direct scene links remain separate under **Scene tags**. Use **Free-form → Relationships** for ordered groups, timed facts and role corrections. Choose **Guided** to return to the same draft.
4. **Review changes** shows one combined diff. Check retained hidden answers, tag ownership and performer links. **Back to editing** keeps the draft. **Cancel edits → Discard edits** clears it. Only **Save changes** commits to Stash.
5. **Pause** retains the draft for this tab. Choose the same scene again to resume. Reloading an editor or review also checks for recovery. The recovery copy includes unsaved metadata and staged frames. Use a private development session and discard drafts before leaving a shared device. Closing the tab can lose this copy. Invalid fields, disabled storage and quota limits can prevent caching. A warning identifies when to keep the current page open. A compatible older profile can be migrated after confirmation. This retains answers and returns to the first prompt. If the scene, primary file, definitions or instance changed, or the version is unsupported, export the recovery copy for manual reconciliation before discarding it. Never treat this copy as a backup of saved data.

With the guarded server stopped and the release staged under `.dev`, run `uv run --locked python -m m8_probe`. The probe starts its own disposable lab, checks cancellation, role changes, draft recovery, review and save failure, and verifies a successful write after restart. On Linux set `PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"` first. Synthetic screenshots are under `.dev/run/m8-review/`.

## M10 rule and profile authoring

With the development instance running and the optional synthetic tags seeded, open [Rules & Profiles](http://127.0.0.1:9998/plugin/smx/assets/index.html#rules-profiles). The Rules and Profiles tabs share one configuration draft. Create a Ground or Profile rule, choose Always or Conditional execution and add actions. Use the shared illustrated tree to browse category and tag references. Incompatible categories and tags remain visible with disabled selection controls.

For an outfit constraint, create a Ground rule, choose performer for Evaluate for, choose Hard and Always, then choose Limit category count. Select Clothing → Outfits, include linked appearances, choose Distinct tags and set Minimum to 0 and Maximum to 1. This limits distinct confirmed outfit tags per linked performer in each scene. Select a scene in Diagnostic preview to inspect the rule's outcome. Use ground-only or a selected profile rule set.

On the Profiles tab, create or reorder a profile, select its Profile rules and add tag-selection questions using the same artwork tree. Validate and review the configuration before saving. The server registry retains its revision across restarts. A paused scene draft from an earlier revision requires explicit migration and retains its answers.

With the release deployed and the guarded development instance stopped, run the disposable browser probe using the established local browser environment. On Linux, set the repository-local Chromium path first.

```bash
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
uv --no-cache run --locked python -m m10_probe
```

The probe verifies the pinned schema, rule scopes, category and tag availability, gender choices, invalid references, derivation cycles, a hard outfit limit, profile ordering and membership, multi-selection, draft migration and restart persistence. Desktop and mobile screenshots are stored in .dev/run/m10-rule-*.png, m10-profile-*.png and m10-category-picker-*.png. It uses synthetic data in a separate disposable instance.

## M11 soundtrack verification

Follow the [soundtrack workflow](soundtrack.md#m11-workflow) to create a song and recordings, edit scene usages, and add the optional soundtrack question to a profile. Overview displays the song summary and opens the dedicated Soundtrack tab. Use Contextual search for linked songs and usage criteria.

With the release deployed and the guarded development instance stopped, run the disposable probe.

```bash
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
uv --no-cache run --locked python -m m11_probe
```

On Windows use the established Edge setup. The Linux probe verifies catalog artwork, overlapping and repeated ranges, usage identification and native projection, reviewed export/import, optional profile membership, saved usage filters, stopped backup restore and mode switching. Captures under `.dev/run/m11-*.png` show the song browser, Overview and guided and free-form soundtrack panels at desktop and phone widths.

## M12 dashboard and tagging queue verification

Open [Dashboard](http://127.0.0.1:9998/plugin/smx/assets/index.html#dashboard), select a tagging profile and follow a completeness count into Tagging queue. Select scenes and save the queue. Open or resume an item to tag in the guided editor, then return to the queue after saving to see updated progress. Use Previous scene or Skip / next scene to change the persisted cursor. Dashboard section order/visibility and interface defaults can be changed in [Settings](http://127.0.0.1:9998/plugin/smx/assets/index.html#settings); the built-in order and Quick/guided defaults remain the initial state.

For a staged batch, select synthetic scenes, choose an Organized value and stage the changes. Review each before/after value, approve the intended scenes and commit. Re-stage an unresolved scene after reviewing any intervening changes.

With the release deployed and the guarded development instance stopped, run the disposable M12 probe. On Linux, set the repository-local browser path.

```bash
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
uv --no-cache run --locked python -m m12_probe
```

The probe checks applicable denominators, reviewed unknown versus unanswered, progress after save, server-backed queue resume after restart, selective batch approval and conflict recovery. Captures under `.dev/run/m12-dashboard-*.png` and `.dev/run/m12-queue-*.png` show both desktop widths and a narrow viewport.

## M12A.5c Settings and preference verification

Open [Settings](http://127.0.0.1:9998/plugin/smx/assets/index.html#settings) under **Configuration**, separate from Administration and with Classic Stash still reachable. Change display (Graphite dark/Light, compact/comfortable density, collapsed/expanded desktop navigation), new-entry browsing defaults for Scenes, Characters, Tags, Categories and Songs, tagging defaults (valid rule profile ID, guided/free-form mode, player share 35–65) and Dashboard section order/visibility. **Save preferences** applies and verifies the new values live; editing the draft does not restyle the app. **Cancel changes** discards dirty edits after confirmation. **Reset SMX defaults** stages the exact built-ins without deleting the helper row, can be cancelled, and writes only when saved.

Browsing defaults apply on fresh collection entry and retained history/search/filter/view state wins. Neutral Dashboard/Queue entry follows saved mode; fresh profile choices use Quick or the first valid profile when the saved profile is unavailable, while active queues retain their saved profile and recovered drafts keep their cached profile with a mismatch notice. The browser-local `smx.nav.expanded` and `smx.scene.split` overrides take precedence for rail width and player split; **Use saved layout in this browser** clears only those two keys, never server preferences or recovery drafts. A malformed/unsupported stored preference row leaves Settings read-only with built-in or last verified values and a Retry path.

Preferences live in row 6 of `config/smx-taxonomy.sqlite` through `preferences.read`/`preferences.commit`, as `{version:1,revision,values}` with strict keys/enums/bounds and a 16 KiB UTF-8 cap. Commits validate before opening/creating the database and again inside `BEGIN IMMEDIATE` at the next revision; unknown/malformed/future data is never normalized or overwritten. No Stash config, native metadata or second store is used. Reset commits defaults at the next revision rather than dropping the row.

With the release deployed and the guarded development instance stopped, run the disposable preference persistence and browser probe:

```bash
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
uv --no-cache run --locked python -m m12a5c_probe
```

The probe creates a disposable marked lab, seeds synthetic data and a `quick` queue, exercises verified Save/cancel/reset/stale revision/lost response/injected failure/read-only recovery, checks consumers and browser-local override reset, then restarts the owned Stash process to verify saved defaults, second-context persistence and default restoration without changing native metadata, native config, unrelated helper rows or queue state. Captures are under `.dev/run/m12a5c-review/`; logs are under `.dev/run/m12a5c-*.log`.

## M12A.5d integrated A.5 acceptance probe

With the release deployed and the guarded development instance stopped, run the combined guarded probe:

```bash
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
uv --no-cache run --locked python -m m12a5d_probe
```

It creates one disposable marked lab containing synthetic settings, songs/recordings, scene/review/usage evidence, a Decision tag gate and queue state, then runs the integrated main journey, a fresh authenticated context after an owned process restart with a temporary password, and a stopped backup/restore stage. It verifies Settings caches/preference reset, Songs/detail/usage flows, Dashboard metrics and native performer updates, Queue failures/stale conflict/skip/finish/restart, selective batch Organized recovery, zero horizontal overflow and no metadata-time media stream requests. Captures for Light and Graphite at 1920×1080, 1440×900 and 375×812 are written under `.dev/run/m12a5d-review/`; logs are under `.dev/run/m12a5d-*.log`.
