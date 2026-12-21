# Implementation and verification history

**Approved through M10.** The [roadmap](../ROADMAP.md) tracks scope, the [acceptance checklist](acceptance.md) defines regression coverage and the [development guide](dev-environment.md) gives reproducible commands. All live checks used isolated synthetic data on official Stash v0.32.1 (build `297623e8a`, app and database schema 86).

For detailed runs through M8, use `git show 00cf410:docs/progress.md`.

## M10 rule and profile editors · 21 December 2026

M10 was approved for commit on 21 December 2026 after the acceptance feedback recorded below. M11 is the next gated milestone. The final pre-commit rerun passed Svelte and both TypeScript checks and all 175 Vitest tests. See the [authoring workflow](rules-and-questionnaires.md#m10-authoring).

- `src/ui/rules/Library.svelte` and `Node.svelte` provide rule and profile lists, deep-link editors, conditional trees, grouped operation choices, separate IF and THEN cards, scoped numeric controls, numbered question order and keyboard-operable move actions, tag selection, scene preview and explicit review. `Shell.svelte` and `routes.ts` integrate navigation and unsaved authoring protection.
- `src/core/rules/config.ts`, `evaluate.ts` and `questionnaire.ts` use the M7 validation and evaluation engine. Question IDs and semantic fields remain stable. Labels and profile membership can change. Unused questions can be archived without dropping their recorded answers. Category visibility applies to selectable options, and hidden choices retain their existing facts. Explicit negative snapshots take precedence over legacy blanket None inference.
- `src/adapters/stash/rules.ts` uses instance-scoped native tag IDs and the verified legacy scene mapping. `plugin/taxonomy.py` stores versioned configurations in independent registry row 3 using an atomic revision comparison. The adapter checks configuration references and compatibility against the current library before commit and verifies the returned document. The helper also checks revision, unique IDs and preservation of existing question semantics.
- `src/ui/scenes/Browser.svelte`, `Editor.svelte`, `Guidance.svelte`, `QuestionStrip.svelte` and `draft.ts` load persisted profiles, apply authored rules and expose diagnostics and proposals. Hard validation blocks review. Recovery retains prior answers and requires explicit revision migration. Review displays the current tab's affected recovery copies. Existing M8 tab-local recovery constraints continue to apply.

CachyOS x64, Ryzen 7 5825U, Python 3.12.15, Node 24.18.0, local Chromium in `.dev/browsers`. Official Stash v0.32.1 schema SHA-256 `a11f38d2ef5f74e22161f6daabd28bbec9df3b50f2885b57a6656ad1b07e5a22`. Live tests used guarded isolated synthetic data.

| Check | Evidence |
|---|---|
| `npm run check`, local `tsc -p tsconfig.core.json`, `tsc -p tsconfig.json` | Passed, zero Svelte warnings or errors. |
| `npm test` | 168 passed in 18 files, including authored question order, stable identity, category visibility and archival. |
| `uv --no-cache run --locked ruff check plugin/taxonomy.py m10_probe.py test_rules_registry.py`, `mypy --explicit-package-bases` on those files, `python -m unittest -q` | Ruff and mypy passed. Python suite passed 15 tests, including independent registry revisions and stale configuration writes. |
| `smx-dev deploy`, `python -m m10_probe` | Live probe created and reordered a profile, added an eyewear question, rejected a derivation cycle and mismatched question reference, evaluated a scene, reviewed and saved, then migrated an older draft with the original answer retained. A fresh browser after restart reopened the saved order and question. |
| `python -m m8_probe`, `smx-dev test` | Passed M5 fixture setup and M8 cancellation, save, restart stages. Shell suite passed 6 playground, 3 normal, 1 disabled and 1 authenticated cases. |
| `npm run build` twice, final `smx-dev status` | All six relative output paths and SHA-256 digests matched. The development server was stopped. |

Captures in `.dev/run/m10-rule-*.png` and `.dev/run/m10-profile-*.png` cover 1920×1080, 1440×900 and 375×900 with no document horizontal overflow. Both Graphite and a simulated light token state were reviewed. Comparison operators use pressed buttons, distinct IF/THEN borders label condition versus action, and ordered questions have move and removal controls. The first Chromium attempt lacked `PLAYWRIGHT_BROWSERS_PATH`; reran with the repository-local path. Fixed implicit-label locators, the rule detail route, a type-narrowing error, a mypy namespace invocation, and profile sequence alignment and numbering. The existing Rollup annotation and large-bundle warnings persist.

**Review limits.** Configuration review can inspect only recovery copies in the current tab. Other tabs and future resumes detect revision mismatch. Existing question selection semantics are deliberately immutable, so semantic changes require replacement membership and, when unused, archival. M10 verified restart of the existing registry, with no separate M10 backup/restore run. Real proxy, Windows, physical touch and screen reader checks remain untested. No M11 work was started.

### M10 acceptance feedback — rule activation and visual category picker

- `src/core/rules/config.ts`, `evaluate.ts` and `questionnaire.ts` add optional rule activation and profile membership IDs. Legacy rules remain Ground rules. New rules default to profile-specific activation, and the built-in pair question rule belongs to Detailed. Validate membership references and cycles within each effective rule set. Ground-only evaluation is available without a profile. No full-library scan was added.
- `src/adapters/stash/sceneEdit.ts` checks ground rules at scene review and the configuration revision at save, covering scene editing and identification via the shared save entry point. `plugin/taxonomy.py` rejects missing or ground-rule membership IDs.
- `src/ui/rules/Library.svelte` separates Rules and Profiles into route tabs with independent lists while preserving the shared draft. Ground and Profile activation cards explain scope, and membership can be changed from either editor. Preview offers ground-only or profile plus ground.
- `src/ui/rules/CategoryPicker.svelte` and `src/adapters/stash/rules.ts` browse roots, branches and leaves through actual primary and secondary links. Select a whole category with descendants or individual tags across leaves. Use existing category/tag art, explicit catalog mappings, shared Picture and MediaGrid. Unclassified tags have a separate entry. Preserve stable keys and show selected items with individual removal.
- Updated `m10_probe.py` and `tests/e2e/rules.spec.ts` to seed a two-level category with real local catalog artwork, drill down to a leaf, select an illustrated tag, assign a profile rule, compare ground-only and profile previews and reopen memberships after restart. An initial run reached both previews but filled the previous rule name during hash navigation. The test now waits for the new editor before filling its name.

| Check | Result |
|---|---|
| `npm run check`, both local TypeScript compilation commands | Passed with zero Svelte errors or warnings. |
| `npm test` | 170 passed in 18 files, including scoped activation, ground validation and invalid profile membership tests. |
| Ruff and mypy on changed Python files, `uv --no-cache run --locked python -m unittest -q` | Passed, including 15 Python unit tests. |
| `smx-dev deploy`, `python -m m10_probe` | Both live stages passed, including profile assignment persistence, invalid reference/cycle rejection, ground-only preview, profile preview, visual category drill-down, artwork and draft migration. |
| `python -m m8_probe`, `smx-dev status` | Passed M5 fixture setup, guided cancellation, save and restart. Server stopped. |

Inspected captures at 1920×1080, 1440×900 and 375×900 in `.dev/run/m10-rule-*.png`, `m10-profile-*.png` and `m10-category-picker-*.png`. No horizontal overflow. Existing bundle warnings persist. Linux synthetic data only. M11 remains unstarted.

### M10 acceptance feedback — unconditional rules, category criteria and gender

- The pinned generated GraphQL schema lists six GenderEnum values. Added a shared GenderField and pure canonical normalization in src/core/gender.ts. The rule editor uses named choices instead of its previous generic identifier input. Character editing uses the same choices, retaining local identity and unknown evidence.
- src/core/rules/config.ts adds the always expression, category presence and explicit absence, recorded-category-count comparisons, and category limit, disallow and suggestion actions. Category references include descendant membership and optional linked subjects. Validate category IDs, numeric bounds, scope and derivation dependencies. Legacy tag conditions and actions retain their original semantics. src/core/rules/evaluate.ts counts canonical distinct tags by default or confirmed assignments when requested. A performer can aggregate explicit performer references, linked characters and appearances within the scene. The resolver exposes observed counts for limit violations.
- src/ui/rules/ReferenceTree.svelte supplies expandable category branches and leaf tags for rule references, with a selected primary path and keyboard-operable controls. Library.svelte exposes Always or Conditional execution, with the IF editor absent for Always. Node.svelte provides category count settings and category actions. Diagnostics in the editor and preview identify the category, entity and observed/allowed count.
- m10_probe.py seeds two outfit tags on two appearances belonging to the same linked performer. tests/e2e/rules.spec.ts authors the unconditional hard Ground rule, selects Clothing / Outfits from the tree, confirms the linked-appearance and distinct-tag settings and previews two distinct tags against a maximum of one. Saves the configuration, migrates the paused draft, verifies scene review is blocked, and reopens the configuration in a fresh browser after restart. Also verifies all six gender choices and category-based derivation-cycle rejection.

| Check | Result |
|---|---|
| npm run check and both TypeScript compilation commands | Passed with zero Svelte errors or warnings. |
| npm test | 174 passed in 18 files, including category evidence, secondary path deduplication, distinct tags versus facts, direct and linked performer contexts, and gender normalization. |
| Ruff and mypy on m10_probe.py, plugin/taxonomy.py and test_rules_registry.py | Passed. |
| uv --no-cache run --locked python -m unittest -q | 15 passed. |
| smx-dev deploy and python -m m10_probe | Passed creation and restart stages with pinned schema. Verified outfit violation and persisted rule. |
| python -m m8_probe | Passed M5 setup and guided cancellation, save and restart after the gender editor and category rule changes. |
| npm run build twice and final smx-dev status | All six relative output paths and SHA-256 digests matched. Development server stopped. |

The browser captures in .dev/run/m10-rule-tree-*.png, m10-outfit-limit-1440.png and m10-rule-gender-1440.png show the new controls. Reviewed 1920×1080, 1440×900 and 375×900 without horizontal overflow. Existing Rollup warnings remain. Linux synthetic data only. Rule counting is scene-local. M11 remains unstarted.

### M10 acceptance feedback — shared profile and rule reference tree

Moved ReferenceTree.svelte into src/ui/shared and reused it from Node.svelte and CategoryPicker.svelte. The profile question picker uses the same expandable primary/secondary category hierarchy as the single-reference rule controls, with an inline multiple-selection mode and category/tag thumbnails. Selecting a category and selecting individual compatible tags remain independent. Existing category descendant behavior, explicit tag IDs, removal summary and context filtering are preserved. Expanded branches and selected tag state survive subsequent category/tag selections.

Updated tests/e2e/rules.spec.ts to select an entire category and tags in two different leaves, collapse/reopen branches, toggle tags and verify the saved selections after a Stash restart. The existing rule tree and outfit-limit tests ran in the same journey.

- npm run check and both TypeScript compilation commands passed with zero Svelte errors or warnings. npm test passed all 174 tests.
- smx-dev deploy and python -m m10_probe passed both live stages. The isolated development server was stopped. Two production builds reproduced all six output paths and SHA-256 digests.
- Reviewed the profile tree captures in .dev/run/m10-category-picker-*.png at 1920×1080, 1440×900 and 375×900 without horizontal overflow. Existing bundle warnings remain. Linux synthetic data only. M11 remains unstarted.

### M10 acceptance feedback — matching artwork trees and contextual availability

- The shared src/ui/shared/ReferenceTree.svelte renders the same small category/tag artworks in single-reference and multiple-selection modes. Rule nodes pass the instance artwork map through nested conditions. The showArtwork property defaults to true and can be disabled. Selection rows share the same indicators.
- src/core/taxonomy.ts computes availability from eligible tag memberships and their ancestors through primary and secondary links. Categories without eligible tags and incompatible tag rows remain visible but disabled. Disclosure controls remain usable to inspect their contents. Profile eligibility reuses the direct guided-signature predicate from questionnaire.ts. Rule category availability uses the same linked-subject types as the evaluator, so per-performer outfit limits remain selectable when linked appearances are included. The unsaved question composer removes incompatible selections on context changes. Existing rule references remain visible with an incompatibility notice.
- tests/unit/reference-tree.test.ts verifies enabled and disabled secondary paths, expansion of incompatible branches, selection and the artwork toggle. The M10 lab now includes a scene-only category and an empty category. The live journey verifies scene versus appearance in profile creation, artwork in both rule selectors, disabled tags and categories, and the per-performer linked-scope toggle.

npm run check and both TypeScript compilation commands passed with zero Svelte warnings or errors. npm test passed 175 tests in 19 files. Ruff and mypy passed for the changed M10 fixture. Both stages of smx-dev deploy and python -m m10_probe passed against the pinned isolated Stash instance; the server was stopped. Two production builds reproduced all six output paths and SHA-256 digests. Captures in .dev/run/m10-rule-tree-*.png and m10-category-picker-*.png were checked at 1920×1080, 1440×900 and 375×900 without horizontal overflow. Existing bundle warnings remain. Linux synthetic data only. M11 remains unstarted.

## M9 contextual scene search · 21 December 2026

The [search guide](search.md#m9-search-behavior) and README cover the workflow. M9 was approved for commit on 21 December 2026.

- `src/core/search.ts` evaluates one quantified group with three-valued logic, role counts, overlap and the taxonomy membership index. `questionnaire.ts` snapshots offered tag keys on new explicit None answers. Historical blanket answers without exclusions remain insufficient for tag-specific negatives.
- `src/adapters/stash/search.ts`, `probe.graphql`, `probe.ts` and regenerated `generated.ts` use the pinned schema and full native candidate superset. No contextual projection is assumed fresh. Only the match window survives each scan. `plugin/taxonomy.py` stores versioned searches in row 2 of the existing registry with independent revision checks. The adapter validates query structure before writes and on reads.
- `Shell.svelte`, `scenes/Browser.svelte`, `Advanced.svelte` and `Saved.svelte` add scoped criteria, incomplete counts, history restoration and saved search management. `m9_probe.py`, Playwright search and shell specs, Vitest search, search-pages and questionnaire tests and `test_saved_searches.py` exercise these paths.

CachyOS x64, Ryzen 7 5825U, Python 3.12.15, Node 24.18.0, local Chromium in `.dev/browsers`. Python lab commands used `uv run --locked` and only disposable synthetic data.

| Check | Evidence |
|---|---|
| `npm run check`, local `tsc -p tsconfig.core.json` and `tsc -p tsconfig.json` | Passed, zero Svelte warnings or errors. |
| `npm test` | 166 passed in 18 files. Includes a three-batch scan of 83 records, ten matches, one malformed document, exact second page and cancellation. |
| Ruff and mypy on changed Python files, `python -m unittest -q` and `python -m unittest -q test_saved_searches` | Passed 13 existing tests and the added stale revision, future version and independent taxonomy write test. |
| `smx-dev deploy`, `python -m m9_probe` | Verified pinned schema and live plugin. Three same-appearance matches, four across variants and five scene-wide despite absent projection. Reversed roles, explicit exclusions, missing evidence, save and fresh browser after restart, rename, update, delete, two-page result IDs, playback return and a simulated deleted reference. |
| `smx-dev test`, `python -m m8_probe`, `python -m m4a_probe` | Shell passed 6 playground, 3 normal, 1 disabled and 1 authenticated. M8 passed all four stages including fixture creation. M4A passed the authenticated native workflow after lazy loading contextual controls. |
| `npm run build` twice | All six relative paths and SHA-256 digests matched. Existing Rollup Zod annotation and bundle size warnings remain. |

Review captures in `.dev/run/m9-review/` cover docked 1920×1080, overlay 1440×900 and 375×900 without horizontal overflow. The long form scrolls with sticky Apply and Clear controls. Linux only. No live proxy or Windows run. The same registry backup mechanism applies, but this run verified restart only.

The first browser launch missed the local Chromium path. The Python guards required loopback access. Fixed Svelte naming and syntax errors, a Python type error, a select locator and the old shell placeholder expectation. M4A initially detected two registry reads sent as GraphQL mutations when using native filters. Loading definitions only on contextual expansion restored the original no-mutation assertion.

Measurements for M12A are single runs. `vitest run tests/unit/search.test.ts --reporter=verbose --silent=false` took 1.05, 7.33 and 27.17 ms for 100, 1,000 and 5,000 lightweight records respectively, excluding decoding, validation and network. The live nine-scene candidate request measured 6.797 and 8.006 ms in two runs, each with 11,222 decoded bytes. Each contextual page rescans all native candidates. Concurrent same-count library changes across pages cannot be ruled out by the pinned API.

## Playground fixtures

`smx_dev.py` shares the registry operation with `m4_probe.py`. Two [seed-tags](dev-environment.md#isolation-and-fixtures) runs verified 36 tags and 12 categories in the existing lab. Chromium opened Glasses, Chasing and Montage at 1920, 1440 and 375 px without horizontal overflow. Ruff and mypy passed after adding a missing list annotation. `python -m unittest test_smx_dev test_taxonomy_artwork` passed 13 tests, including role constraints and name conflicts.

## M8 verification · 20 December 2026

Commit `00cf410` added [Quick and Detailed profiles](rules-and-questionnaires.md#m8-built-in-profiles), the guided step carousel, collapsed appearance rows and a shared draft for guided and free-form editing. The [questionnaire](../src/core/questionnaire.ts) uses the M7 evaluator and instance definitions. Both modes show one diff and save through M3. Profile authoring was added in M10.

| Check | Result |
|---|---|
| `npm run check` and local `tsc -p` with `tsconfig.core.json` and `tsconfig.json` | Passed. Svelte reported zero errors and warnings. |
| `npm test` | 160 passed in 16 files, including nine questionnaire tests covering equivalent edits, context identity, negative answers and recovery. |
| `smx-dev deploy` and `python -m m8_probe` | Passed M5 fixture setup, cancellation, save and restart. Cancellation preserved both scenes. A simulated HTTP 503 left the draft intact. Fresh review and retry produced one successful update and one revision. A fresh browser verified the corrected role and native tag after restart. |
| `smx-dev test` | 11 Playwright cases passed across playground (6), normal (3), disabled (1) and authenticated (1). Final status stopped. |
| `npm run build` twice | All six relative paths and SHA-256 digests matched. Vite warned about removed Zod annotations and a large bundle. |

The browser journey covered empty and reviewed rosters, retained hidden answers, keyboard navigation, collapsed new appearances, Back/Forward, switching modes, pause, reload, focus restoration and simulated `/lab` routing. Review captures in `.dev/run/m8-review/` showed three steps on desktop and one at phone width without page overflow. Longer labels elide at 1440 px. The active context appears in full below the question.

The M5 and M6 probes passed after fixing a second navigation guard on discard and lost assignment focus on deep links. M4A and M5A passed after result navigation and profile migration changes. The final roster and carousel revision repeated M8 and the shell suite. An interrupted shell run left an owned server running. The CLI verified and stopped it before the successful rerun.

**Recovery limits.** The [tab-local copy](../src/adapters/stash/draft.ts) depends on valid fields and available storage. Closing the tab risks unsaved work. A compatible prior profile was tested with a synthetic revision offline. Changed baselines require manual reconciliation. Saved metadata remains on the server.

## Earlier milestones

The counts below are passing Vitest totals at each milestone. Commit IDs identify the changes and their detailed file inventories. Run the named probes with `uv run --locked python -m <module>` from a stopped development instance.

| Date (2026) | Milestone and commits | Verified outcome |
|---|---|---|
| Dec 17 | M0A · `ea65b0b` | [Guarded CLI](../smx_dev.py) passed seven Python safeguards, including foreign PID, occupied port, traversal, junctions, hard links and reset confirmation. Ten clips, two tags and three performers had identical mappings after reseeding, restart, regeneration and stopped restore. The fixture validator checked 177 originals, 33 categories, seven assignments and 21 scenarios. |
| Dec 17 | M0B · `9ecd3ce` | Three unit, eight Python and four browser tests passed. Verified ten fragment routes, one mount, cleanup, keyboard history, Classic Stash return, relative assets, authenticated and disabled startup, and watch rebuilds without restarting Stash. The navbar selector depends on the pinned version. |
| Dec 17 | M1 · `066a997` | 11 tests and `m1_probe` passed. The [capability matrix](persistence.md#capability-matrix) records field semantics, schema fingerprint, payload sizes, helper concurrency, ZIP import and restore. Startup was corrected to preserve SMX settings. Stash accepted stale writes, establishing the [single-tab constraint](decisions.md#approved-m1-editing-assumption). |
| Dec 17 | M2 · `f3c4883` | 46 tests including 35 offline [domain checks](data-model.md). Validated typed references, local identities, slot counts, symmetric ordering, directional inverses, timing and review states against fixtures and the full catalog. Core compiled independently of DOM and Node types. |
| Dec 17 | M3 · `154904f` | 54 tests and `m3_probe` passed on ten scenes. [Synchronization](synchronization.md) preserved multiple owners, legacy data and unrelated fields. Exercised stale previews, missing IDs, duplicate submits, no-ops, lost responses and reviewed recovery after a simulated partial write. An invalid performer left one combined mutation unchanged. General atomicity remains unproven. |
| Dec 17 | M3A · `bd37e40` | 76 tests and ten browser journeys passed. [Graphite](design-system.md) introduced shared controls, themes, responsive navigation and the docked or overlay inspector. Release and playground builds reproduced independently. Release checks excluded fixture routes and assets. |
| Dec 18 | M4 · `1bdab64`, `99548e8` | 109 unit, ten Python and ten shell tests passed. `m4_probe` verified [category and tag](categories.md) edits, interrupted batch recovery, restart, restore, ambiguous Pop/Rap mappings, JPEG categories, PNG tags, restricted SVG replacement and Classic Stash display. A Windows blob lock blocked immediate image replacement or removal. Restart allowed reviewed replacement. GIF and WebP were not separately exercised. |
| Dec 19 | Linux support · `f881e4f` | 109 unit and 11 Python tests passed, plus the fixture validator, Ruff, mypy, four browser modes and M1, M3 and M4 probes. Platform guards fixed Windows-only attributes. Async schema input fixed Linux EAGAIN failures. The pinned schema matched. |
| Dec 19 | M4A · `db41c3f` | 114 tests and `m4a_probe` passed. Verified authenticated filtering, pagination, direct playback, metadata-only inspection without streaming, list restoration and playback recovery. The [primary-file limit](dev-environment.md#m4a-scene-browser-and-playback) applies even with a secondary file ID in the stream query. |
| Dec 19–20 | M5 · `1ac6a7b`, `807fc5e` | 119 tests and eight `m5_probe` stages passed. [Scene editing](dev-environment.md#m5-scene-editing-and-local-characters) kept local identities, variants and player state through identification and performer repair. Frame upload failure retained the draft. Restart and restore preserved the image and native thumbnail. Metadata normalization fixed spurious stale previews. |
| Dec 20 | M5A · `3acb37e` | 127 tests. `m5a_probe` verified 16 characters, 18 appearances and 15 unknowns falling to 14 after identification, including colliding local IDs, shared performers, permission retry and restart. Ten M5 stages covered native tag and URL changes, protected links and restore. [Galleries](dev-environment.md#m5a-character-galleries) scan sequential pages, so total transfer and memory scale with library size. |
| Dec 20 | M6 · `dfa77de` | 132 tests and `m6_probe` passed. [Relationships](dev-environment.md#m6-contextual-assignments) supports mapped and unmapped tags, ordered and unlimited roles, repeated events, timing, inverse edits and explicit last-owner removal. New keys use instance-scoped native IDs. Legacy SVG references need a recorded owner or explicit mapping. Review checks all definitions in bounded pages. |
| Dec 20 | Generated covers · `1860916` | 137 tests and the M4, M4A, M5 and M5A probes passed. Stash returned HTTP 200 with a 733-byte SVG for missing scene images and `default=true` for tag and performer placeholders. Deterministic local covers handle placeholders, 404s and unsupported types. Valid artwork takes precedence. |
| Dec 20 | M7 · `5cc32b8` | 151 tests including 14 offline [rule checks](rules-and-questionnaires.md#m7-offline-evaluation-contract). Verified three-valued logic, scoped quantifiers, incomplete rosters, hidden answers, hard conflicts, soft overrides, bounds and derivation cycles. Derivations remain proposals. |

## Measurement baselines

**M4A initial list.** On a Ryzen 7 5825U at 1920×1080 with nine synthetic scenes, authenticated Chromium 160 and Playwright routing, two GraphQL requests transferred 3,865 bytes in 19 ms. Nine covers transferred 7,954 bytes in 12 ms. Each interval spans the first request start to the last response end in its group. This single local observation excludes application loading. M12A will compare larger libraries.

**M3A gallery density.** Each entry gives columns × complete rows and tile width in CSS pixels, with navigation collapsed and the panel closed. Dashes indicate unmeasured combinations. The [gallery runbook](dev-environment.md#graphite-review) describes the 34 local captures.

| View | 1920 × 1080 | 1440 × 900 | 375 × 812 |
|---|---|---|---|
| Scenes | 5 × 3, 357 | 4 × 3, 329 | 1 × 2, 343 |
| Characters and unknowns | 7 × 2, 251 | 5 × 1, 261 | — |
| Tags | 10 × 4, 172 | 7 × 3, 183 | 2 × 2, 168 |
| Categories | 6 × 2, 295 | 5 × 2, 261 | — |
| Songs | 9 × 3, 193 | 7 × 3, 183 | — |

## Test environments and gaps

- Windows x64 build 26300 through M4 used Edge, uv 0.6.5, Python 3.12.4, Node 24.18.0, npm 12.1.0 and FFmpeg/ffprobe N-125875-g5d4d3bdc61-20260731. The initial Windows setup reused a manually downloaded, digest-verified executable. The CLI download path was not independently exercised there.
- CachyOS x64 from the Linux port through M8 used Python 3.12.15, Node 24.18.0, npm 11.16.0, FFmpeg/ffprobe n9.1 and Playwright Chromium from `.dev/browsers`. UI checks covered 1920×1080, 1440×900 and 375×812. Browser evidence lives under `.dev/run/` and is excluded from Git.
- Later Windows builds, a real reverse proxy, physical touch devices, screen readers and production libraries remain untested. Browser cache lifecycle and prefix tests used simulations.
