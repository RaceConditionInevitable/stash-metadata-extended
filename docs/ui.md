# SMX interface and browser acceptance

## Daily workflow

A user should be able to find a scene, watch it, inspect its characters, tag it, correct an answer, save and return to the same results inside SMX. The persistent shell owns navigation. **Classic Stash** is an explicit exit for fallback, server administration, scanning and file management. Keep these functions in Stash. A standalone user experience still uses the [existing plugin architecture](../ARCHITECTURE.md).

## Shared contract

Every UI milestone follows the [design system](design-system.md) for layout, tokens, media geometry, navigation, contextual panels and responsive review.

- Build with Svelte 5 runes, strict TypeScript, Vite and scoped CSS. Use shared light and dark tokens, accessible native controls, responsive layouts and familiar Stash interactions. Keep domain logic in pure TypeScript and platform access in adapters.
- Routes below are fragments of the existing same-origin `/plugin/smx/assets/index.html` entry relative to the configured base path. Preserve the ten M0B fragments. Future examples use `{id}` for one encoded stable ID segment. Resolve native IDs against the current instance and local IDs against their scene. Never route by display name. Keep secrets, unsaved answers and arbitrary file paths out of URLs.
- Extend the existing fragment resolver at M3A. Support deep links, refresh, Back/Forward, active navigation, focus restoration and return to list position, search, filters, sort and page. Invalid or missing records offer a safe way back. Keep the existing Dashboard fallback for unknown routes. Mark future sections unavailable until their gates.
- Read through authenticated, same-origin Stash APIs using bounded pagination. Cancel obsolete requests. Use native thumbnails, preview and playback URLs. Do not copy media or fetch arbitrary external resources. Show explicit loading, empty, missing, permission, error, retry and partial-result states where applicable.
- Every editing view stages changes and supports cancellation. Before explicit save, show validation, affected records, native changes and conflicts. Keep a recoverable draft on failure. Use the [M1 storage decisions](persistence.md) and [single-tab assumption](decisions.md#approved-m1-editing-assumption). Preserve external ownership. Browser storage can assist draft recovery or caching only. If a durable server adapter or safe asset path is unproven, document the blocker and stop at that gate.
- The following browser journeys are required Playwright tests in addition to the [shared regression checklist](acceptance.md). They describe future acceptance criteria unless identified as completed. Dialogs and panels inherit their parent route unless a separate fragment is listed.

## M0B completed shell

**Routes and views** — `#dashboard`, `#scenes`, `#characters`, `#unknown-characters`, `#categories`, `#all-tags`, `#songs`, `#guided-tagger`, `#rules-profiles` and `#saved-filters`. Dashboard is the default. The other nine sections originally showed placeholders.

**Actions** — Enter SMX, navigate and return to Classic Stash.

**Persistence** — Route state lives in the fragment. The shell writes no library data.

**Playwright** — Retain coverage for the ten destinations, keyboard navigation, history, refresh, relative assets, login, plugin disable, mount cleanup and CSS isolation. As pages ship, replace only their placeholder expectations. See the [original results](progress.md) for the simulated prefix and lifecycle checks.

## M3 synchronization and M7 evaluation

These are engine gates with no new end-user routes. M3 tests the change plan, conflict diagnostics and explicit commit through the adapter before reusable review controls arrive. M7 tests declarative evaluation offline. Keep the M0B shell intact. M3A demonstrates review states with fixtures and editing views connect them to real change plans as they ship.

## M3A UI foundation

The [Graphite revision](design-system.md) adds fixture compositions inside the same development route. Exercise the rail and drawer, docked and overlay workspace, filter and inspector drafts, independent sizes and list variants. Capture the full gallery at both desktop sizes and inspect the narrow layout before approval.

**Routes and views** — Existing shell routes plus development-only `#dev/components`. The playground presents token samples, layout and navigation examples, media and entity cards, tag chips and selectors, form fields, dialogs, review diffs and feedback states.

**Actions** — Switch preview themes and viewport sizes, traverse breadcrumbs and list/detail examples, select tags, operate cards by keyboard, exercise valid and invalid forms, confirm or cancel dialogs, dismiss notices and retry simulated failures. Include loading, empty, disabled, missing-image, unsaved, conflict and success examples.

**Persistence** — Fixture state resets on reload. No library mutations. Exclude playground routes, fixtures and controls from the distributable build. Use the same components in subsequent product views.

**Playwright** — Exercise both themes and narrow layouts, link history, accessible names, keyboard selection, error focus, Escape and focus return. Verify no mutation requests. Load a release build and prove the playground is absent even by direct URL.

## M4 Categories and tags

**Routes and views** — `#categories`, `#categories/view/{categoryId}`, `#categories/manage` (add), `#categories/edit/{categoryId}`, `#all-tags`, `#all-tags/add`, `#all-tags/catalog`, `#all-tags/uncategorized`, `#all-tags/view/{tagId}` and `#all-tags/edit/{tagId}`. Use branch, leaf and tag cards with images, descriptions, deduplicated counts, canonical breadcrumbs and secondary-path indicators.

**Actions** — Show Add category on the category overview and Add tag in All Tags. Open Edit category or Edit tag for the chosen record from its inspector or detail page. Use a blank creation form and a record-specific editor without a category picker. Preselect the current branch for new children and the current leaf for new tags. Review native tag creation before saving and use the ID returned by Stash for the extension. Browse arbitrary depths, search and sort categories and all tags, filter by subtree and inspect a tag from any path. Create, edit, order, move, link, unlink, convert and delete categories with affected-record previews. Manage artwork or safe references and descriptions. Edit tag metadata, scopes, signatures and named slots. Keep mapping out of the tag forms. Link All Tags to Catalog mappings, with catalog filtering and a searchable tag field per original SVG path. Review explicit instance mappings including staged changes and removals. Mapping never changes artwork. Assign uncategorized tags individually or in bulk, change primary and secondary memberships or explicitly leave a legacy tag unclassified. Preserve original catalog assets and native genre parents.

**Persistence** — Store category records and safe asset references in the server registry. Accept local artwork on both forms and verify native tag images through Classic Stash. Keep built-in icons optional. Store versioned tag extensions on the corresponding native tag. Keep explicit catalog path mappings instance-scoped. Derive child lists and counts. Require migration review for incompatible slot edits. Never create folder tags or delete native tags when reorganizing.

**Playwright** — Reach one tag via two paths and All Tags, then return to the original breadcrumb. Edit its description and memberships, bulk-classify unassigned tags and verify counts after restart. Preview and cancel a move, block a cycle and a shallow secondary path, and verify a deleted category leaves native tags intact. Keep duplicate Pop and Rap mappings unresolved without explicit choice. Test file selection, invalid image rejection, explicit mapping, a newly assigned native image in Classic Stash, restart and restore.

## M4A Basic scene browser and playback

**Routes and views** — `#scenes` and `#scenes/{sceneId}`. Provide a paginated native scene list with media cards, thumbnails, basic metadata and a detail page with file selection and playback.

**Actions** — Search text, filter by native tags and performers, combine or clear filters, sort, change page, open details directly or enable **Inspect on click** for metadata, play, pause, seek and return to results. Use supported pinned API options. Clearly distinguish native flat tags from contextual evidence.

**Persistence** — Read native scene metadata and streams. Keep list state in navigation history. No SMX metadata write or saved-search registry at this gate.

**Playwright** — Combine filters, sort and page across synthetic data. Verify direct keyboard navigation and optional metadata inspection, open a result, play and seek, refresh detail and return to the same list. Exercise empty results, missing thumbnails and unavailable streams. Verify browsing alone does not download full videos.

## M5 Scene detail and characters

**Routes and views** — Expand `#scenes/{sceneId}` in place. Provide player, file context, metadata overview, scene tags, character and appearance cards, review status and defined panel locations for contextual metadata, relationships and soundtrack. Preserve player position when switching panels on the same file.

**Actions** — Edit the native title, date, director, code, description, rating, organized status, URLs and direct scene tags in Overview. Search existing tags by name and choose by native ID. Require a signature that can take the scene alone without timing. Keep legacy and shared links protected. Stage these fields together with occurrence edits and review before saving. The scene roster includes identified occurrences, local unknowns and native-only links with individual and adopt-all actions. Offer re-link, replacement, return to unknown and reviewed occurrence removal when an association is missing. Edit local labels, notes, variants, intervals and reference frames; open the global profile separately to change native character fields. Offer timestamp fallback when frame capture fails.

**Persistence** — Save the versioned scene document through M3, including local IDs, appearances, references and provenance. Preserve existing native associations. Use verified asset storage for accepted images. Never replace the native scene thumbnail or create an Unknown performer.

**Playwright** — Add two unknowns, give one multiple appearances, identify it and verify preserved IDs, counts, references and the untouched second unknown after restart. Check panel switching, missing performer handling, failed capture and timestamp recovery. For enabled image saves, reopen the exact captured asset and verify the native thumbnail is unchanged.

## M5A Character browser

**Routes and views** — `#characters` is the canonical native character library. `#characters/performers/{id}` opens the global profile and contextual aggregation; `/edit` opens reviewed global editing. `#characters/occurrences` browses scene occurrences or appearances. `#characters/{sceneId}/{characterId}` and `#characters/{sceneId}/{characterId}/appearances/{appearanceId}` remain scoped detail routes. `#unknown-characters` is the separate unidentified occurrence collection.

**Actions** — Search the full native character library by name, aliases or description. Filter by gender, general tag or native scene association. Inspect a detail card and its native scenes, recorded occurrences and appearances, including contextual relationships. Follow a local occurrence or appearance to its source. Identify a local unknown from its detail by opening the same scene draft used in Guided and Free-form, then review the link or merge. Separate scenes keep their own occurrence IDs for the same global character.

**Persistence** — Derive lists from bounded scene reads and linked performer metadata. Reuse M5 saves. No second identity registry or global unknown record.

**Playwright** — Browse two scenes with colliding local IDs and a shared performer. Open the correct variant, identify one unknown, then confirm the gallery, scene and character detail agree after reload. Check missing references, keyboard traversal and Back.

## M6 Contextual assignments

**Routes and views** — `#scenes/{sceneId}` has a single **Relationships** tab for all assignments. Tags with a saved signature are selectable regardless of catalog mapping. `#scenes/{sceneId}/assignments/{assignmentId}` opens an existing fact. Show the corresponding perspective within character and appearance details.

**Actions** — Select a signature, fill named roles with visible bounds, select multiple participants in one assignment when a role permits it, inspect validation, add optional ranges and repeatable events, and edit or remove one fact from either perspective.

**Persistence** — Keep one stable assignment ID and derive inverse text. Commit through M3 with projection and ownership review. Preserve unrelated direct and external links.

**Playwright** — Assign Glasses to separate wearers, reject a one-person fight and duplicate opposing roles, then edit Defeat from its inverse. Verify one fact after reload. Delete one repeated event and verify the other and its native ownership remain.

## M8 Guided and free-form editing

**Routes and views** — `#guided-tagger` selects a scene and profile. `#guided-tagger/{sceneId}`, `#scenes/{sceneId}/edit` and `#scenes/{sceneId}/review` share the questionnaire, free-form editor and change review.

**Actions** — Start with a validated profile, navigate applicable questions, go back, skip, resume and mark unknown, N/A or explicit none. Switch to free-form editing to add, change or remove supported scene, character, appearance and relationship metadata directly. Return to guidance with answers intact. Review progress by context, resolve errors, cancel or explicitly save. Guidance stays primary.

**Persistence** — One staged draft per scene edit, shared rules and validation, recoverable draft state and one reviewed M3 commit. Preserve hidden answers. Validated profiles use the M10 authoring workflow. The M11 optional soundtrack question shares the same scene draft and review.

**Playwright** — Start in guidance, correct a role in free-form mode, return, skip and resume. Verify question deduplication, retained hidden answers and a single diff. Confirm cancellation leaves Stash unchanged, a failed save retains work and a successful save survives restart.

## M9 Contextual scene search

**Routes and views** — Add advanced controls to the existing `#scenes` list. `#saved-filters` manages saved searches. Applying one returns to `#scenes` with that query. Load Search beside Save search in Scenes applies a saved query in place and resets the current filter draft and result page.

**Actions** — Combine basic criteria with category descendants, same-appearance and same-character constraints, named roles, unknowns, explicit negatives and known interval overlap. Show exact versus incomplete results. Save, rename, update, apply and delete searches. Extend these controls with soundtrack usage criteria in M11.

**Persistence** — Store validated, versioned search definitions with stable references in the server registry. Keep transient result pages out of that registry. Use safe native candidate selection followed by exact evaluation.

**Playwright** — Exclude false cross-character matches, compare variants and reversed roles, distinguish missing from explicitly absent, and verify exact pagination. Save and reopen after restart. Handle deleted references visibly and return from playback without losing criteria.

## M10 Rule and profile editors

**Routes and views** — `#rules-profiles` opens Rules. Separate tabs use `#rules-profiles/rules` and `#rules-profiles/profiles` with detail routes `#rules-profiles/rules/{ruleId}` and `#rules-profiles/profiles/{profileId}`. Include lists, visual editors and a diagnostic preview. Keep the shared configuration draft when moving between tabs.

**Actions** — Create and edit declarative conditions, actions, question order and profile membership. Choose Ground or Profile activation and assign Profile rules to profiles. Choose Always or Conditional execution, use an expandable taxonomy tree for tag and category references, and configure category count limits and named gender comparisons. Show inherited Ground rules in profiles. Preview using ground-only or a selected profile rule set. Create tag-selection questions through the shared expandable taxonomy tree, with category and leaf tag artwork, independent selection of a category and multiple tags, and a selection summary. Both authoring trees disable incompatible categories and tags while retaining their hierarchy. The shared tree supports hiding artwork through its component property. Resolve invalid references and inspect affected drafts before changes.

**Persistence** — Save versioned definitions with stable question IDs in the server registry. Preserve references held by existing drafts and block incompatible changes pending resolution.

**Playwright** — Build and reorder a profile, reject a cycle and a broken reference, preview a rule, save and reopen it in M8. Verify an existing draft retains its answers.

## M11 Soundtrack

**Routes and views** — `#songs`, `#songs/{songId}`, `#songs/{songId}/recordings/{recordingId}` and `#unknown-songs`. Add the soundtrack panel and summary in scene Overview, usage editing to the Free-form Soundtrack tab and the optional profile-managed guided soundtrack question, and usage filters to M9.

**Actions** — Search and page through songs, inspect linked scenes, create or edit a song, manage recordings and versions, and review reassignment before removal. Add, repeat, time, overlap and identify local usages. Open an unidentified usage in its source scene. Distinguish no soundtrack from unreviewed and unidentified music.

**Persistence** — Keep songs and recordings in the durable registry and usages in the scene document. Preserve usage IDs and tags when linking. Global attributes remain suggestions. Project only confirmed scene or usage facts.

**Playwright** — Reuse one song with two recordings in multiple scenes, identify one unknown in the gallery, check retained usage tags and overlapping ranges, and reopen through saved search. Verify restore retains registry links and assets.

## M12 Dashboard and tagging queue

**Routes and views** — Replace the preview at `#dashboard` with actionable progress summaries and resume links. Add `#queue` for pending work, scene selection and batch review. Reuse M8 editor routes.

**Actions** — Inspect incomplete contexts, open a filtered queue, start or resume tagging, skip, advance and revisit scenes. Stage a batch, review per-scene changes, select what to commit and retry only unresolved scenes.

**Persistence** — Derive completeness from applicable review states. Persist resumable queue membership, order and cursor in server-backed SMX state. Keep staged drafts separate from confirmed data. Verify each scene independently.

**M12 workflow** — The selected profile supplies the ordered required questions. Active requirement and completeness rules add applicable question/context pairs. Hidden questions retain answers but do not contribute. A reviewed unknown and an explicit N/A review count as reviewed. A context with no applicable required questions displays N/A. Unsupported or conflicting scene documents appear under Unavailable evidence. Use the context counts to see the individual unanswered questions in the queue.

Save a selection to establish queue membership and order. The cursor is saved when opening a queue item or using Previous scene and Skip / next scene. Return from the guided editor to refresh confirmed progress, then advance or revisit a scene. Queue state is independent of the scene draft and survives a server restart. Replacing an existing queue requires confirmation.

Batch edits currently support the native Organized field. Choose a value, stage selected scenes, inspect each before/after value and select the changes to save. Each item is re-read before its individual write and verified afterwards. Failed items can be re-staged against current evidence and reviewed independently. Successful items are excluded from subsequent attempts. Staging is transient, and the navigation guard protects staged changes.

The dashboard is driven by an ordered, runtime-validated section configuration in `src/ui/dashboard/config.ts`. Adding, removing and reordering supported sections and adjusting their bounded options can be exposed in a later preference editor. M12 uses the hardcoded configuration.

**Playwright** — Follow a dashboard count into the queue, resume after restart, save and observe updated counts. Check zero applicable questions, unknown versus unreviewed and a failed batch item. Verify successful items are not applied twice.

## M12A Settings and complete UI review

**Routes and views** — `#settings` and every delivered SMX view through M12. Include only settings needed by the plugin, grouped by display, browsing and tagging defaults. Keep the Classic Stash exit visible.

**Actions** — Inspect, change, validate, cancel, save or reset SMX preferences. Exercise whole journeys across the dashboard, lists, details, playback, editing, search, queue and settings. Correct inconsistent navigation, controls, focus, layout and feedback before acceptance.

**Persistence** — Document the scope and default of each preference. Use a verified server-backed adapter for durable settings, preserve unrelated keys and limit reset to SMX preferences. Do not edit Stash server settings.

**Playwright** — Change theme and a browsing default, reload and restart, then cancel and reset. Run the cross-view journeys and responsive, keyboard, accessibility and performance checks in the [M12A review](acceptance.md#m12a-complete-ui-review). Verify no changes to native settings or library metadata.

### M12A.5c Settings implementation

- **Routes and layout** — `#settings` is grouped under Configuration, separate from Administration, with the Classic Stash exit always available. One bounded form contains Display, Browsing defaults, Tagging defaults and Dashboard layout; Save preferences, Cancel changes and Reset SMX defaults sit beside an announced status.
- **Display and local overrides** — Theme (Graphite dark or Light), density (compact or comfortable) and desktop navigation (collapsed rail or expanded) apply live only after verified save. `smx.nav.expanded` and `smx.scene.split` remain browser-local overrides that take precedence; **Use saved layout in this browser** clears only those two keys and never instance preferences or recovery drafts.
- **Browsing, tagging and dashboard** — Fresh collections use saved grid/list and bounded size defaults while restored history/search/filters win; compact queue rows, inspectors and embedded pickers ignore those defaults. Tagging defaults select a valid profile ID from current rules, guided/free-form mode and player split 35–65. Neutral Dashboard/Queue entry follows the saved mode; fresh actions prefer the saved profile with Quick/first-valid fallback when unavailable; active queues keep their saved profile and recovered drafts keep their cached profile with a visible mismatch. Dashboard rows are ordered exactly as listed, may be hidden, and if all are hidden Dashboard keeps heading/profile/navigation plus a Settings link.
- **Persistence and safety** — The shared Shell loads one verified preference document from helper registry row 6 (`version:1`, strict keys/enums/bounds, 16 KiB UTF-8 cap, revision-checked commit). Garbage/future rows stay read-only and are never normalized or overwritten; malformed or failed reads show built-in/last-verified values with Settings read-only and Retry. Stale saves show conflict and keep the draft for explicit reload/review; lost commit responses are verified by fresh read; retry is offered only when the base is unchanged. Reset stages the exact built-ins at the next revision rather than deleting data. No Stash config, native metadata, rules, songs, queue or recovery draft is changed as a side effect.

## M13 Migration

**Routes and views** — `#settings/migration` hosts explicit file selection, mapping, dry-run report, confirmation and recovery for supported legacy plugin exports.

**Actions** — Inspect unsupported items and ambiguous mappings, export the plan, verify a backup, approve a batch or cancel, and review rollback conflicts. No plugin installation or removal.

**Persistence** — Dry runs are read-only. Retain the approved plan, idempotency records, backups and recovery evidence under the [migration contract](migration-and-analyzer.md). Preserve native IDs, parent relationships and external ownership.

**Playwright** — Import a synthetic export, resolve a mapping, cancel without writes, then confirm a disposable batch. Repeat it and verify no duplicates. Exercise rollback with an intervening external change.

## M14 Analyzer adapter

**Routes and views** — `#scenes/{sceneId}/suggestions` provides optional local proposal import, evidence review and feedback export within the scene workflow.

**Actions** — Load a versioned file, inspect candidates, accept selected proposals into the M8 draft, reject others and optionally export feedback. Keep ordinary browsing and tagging available without Analyzer.

**Persistence** — Imports remain staged. Only reviewed choices reach the ordinary explicit save. Keep feedback export local and preserve manual facts. No automatic external calls.

**Playwright** — Reject stale instance, scene, file and revision data. Import a valid sample, select a subset, cancel and retry, verify only confirmed additions after reload and repeat normal editing with Analyzer absent.
