# Acceptance tests and regression checklist

Each [roadmap gate](../ROADMAP.md) requires evidence before review. The [route, view, action, storage and Playwright requirements](ui.md) are part of this checklist. Completed gates retain their original scope and [recorded results](progress.md). Future tests below are requirements, not claims that those tests already exist.

## Shared test requirements

Apply the [visual acceptance checks](design-system.md#review-for-every-ui-milestone) for M3A and every later UI milestone.

1. Start with offline fixtures and Vitest for pure domain logic, adapter boundaries and failure cases. Keep the independent core type check. Use Svelte Testing Library for reusable controls and view states. Include loading, empty, missing, validation, permission, error, retry and cancellation cases as applicable.
2. Run each UI milestone's Playwright journeys against the plugin on disposable Stash v0.32.1 with synthetic data. Use mocks for controlled errors and development fixtures. Verify the real request and response path for shipped features. Run enabled, disabled and authenticated shell regressions. Keep browser testing separate from production and personal media.
3. For each new route, exercise direct entry, refresh, Back/Forward, active navigation, keyboard focus, a narrow viewport and Classic Stash return. Test relative assets under the configured prefix. Distinguish simulated prefix coverage from an actual proxy. Confirm one mount, no duplicated listeners and no CSS leakage. A development-only route must also be absent in release artifacts.
4. For reads, verify bounded requests, stale response cancellation, correct pagination and no unintended writes. For edits, verify preview, cancellation, validation, explicit save, reload, process restart, preservation of unrelated records and recovery after partial failure. Check server durability from a clean browser context. Verify backup and restore when a new store or asset type is introduced.
5. Run relevant lint and type checks and a reproducible build. Record OS, pinned versions, commands, actual pass/fail, skipped cases and limitations. Preserve the fixtures, original catalog and approved records. Stop at each gate for review.

## Completed baseline

- M0A isolation: occupied port fails without killing process; symlink escape and path traversal refused; stop foreign PID refused; reset requires marker/confirmation; all effective directories verified; seed twice yields same IDs or stable mapped records; restart/backup/restore valid.
- M0B shell: load plugin, route between pages, return to classic, no duplicate mounts/listeners, assets work after refresh and configured base path, no CSS leak, no production server.
- M1: custom-field merge/removal semantics with sentinel unrelated field, tag custom-field query, actual API error handling, registry read/write/restart/export/restore, image asset round-trip, concurrent editor behavior; log unsupported features.
- M2/M6: one wearer per Glasses assignment but multiple separate wearers allowed; Fighting requires >=2 distinct characters; Defeat roles cannot swap without semantic change; same participant cannot fill opposite roles by default; inverse display uses same assignment; symmetric participant order canonical; interval bounds validated; unknown time not proven overlap; dangling references flagged.
- M7 offline rules engine — Test true, false and unknown, bounded declarative expressions, quantified contexts, invalid references, cycles and hard versus soft diagnostics. Skip gender-specific questions only when absence is established. Preserve hidden answers.
- M8 guided and free-form editing — Test no-character scenes, canonical question and entity deduplication through secondary paths, explicit none, unknown and N/A, progress, back, skip and resume. Both modes must produce the same validation, review diff and saved result for equivalent edits.

## Regression coverage and upcoming gates

| Gate | Additional checks alongside the browser journeys |
|---|---|
| M3 | Exercise direct, appearance, rule and external ownership, legacy adoption, external additions and removals, stale snapshots, missing mappings, partial failures and no-op saves. Preserve unrelated fields, native tags and performer associations. Never create an Unknown performer. Test external drift under the approved single-tab assumption. |
| M3A | Component-test card variants, tags, tokens, navigation, labeled inputs, validation, dialog focus containment and return, status announcements and retry. Compare development and release bundles for playground exclusion. |
| M4 | Exercise every primary and secondary path, minimum depth, cycles, mixed children, duplicate memberships, deduplicated counts, branch conversion, move and delete previews. Verify All Tags, uncategorized bulk reassignment, definition revision checks and artwork fallback. Preserve genre parents, all 177 paths and ambiguous Pop/Rap mappings. |
| M4A | Test native search and combined filters, deterministic ordering across page boundaries, empty and last pages, stale requests, direct navigation, optional metadata inspection without media requests, missing thumbnails and authenticated playback for selected files. Record baseline list timings and transfer sizes for M12A. |
| M5 | Identify unknown A while B remains distinct. Preserve local IDs, variants, timestamps and existing assignments. Flag deleted performers. Test failed image work without losing metadata. Keep one player across panel changes. |
| M5A | Resolve colliding local IDs by scene. Verify a shared performer in different scenes retains distinct occurrences, multiple appearances do not inflate counts and identification updates the correct gallery item. Verify scene-scope filtering, protected legacy links and reviewed tag and URL additions and removals across restart and restore. |
| M6 | Apply the M2/M6 baseline in Relationships. Select tags without catalog mappings and multiple characters in a single role when allowed. Test each role's cardinality and exclusions, ordered and unordered groups, shared inverse IDs, repeatable events, disjoint ranges and projection ownership after removal. |
| M9 | Compare same appearance, same character across variants and any character. Check distinct participants, directional roles, explicit negatives versus missing data, timing overlap, category descendants and unsafe prefilter fallback. Compare exact pages to a known result set and verify saved search reuse. Record candidate and exact evaluation timings for M12A. |
| M10 | Validate stable question IDs, rule and profile round trips, ordering, preview diagnostics, blocked cycles and draft continuity. Verify ground/profile activation, unconditional category limits, distinct tags and assignments, linked performers, pinned gender choices, shared artwork tree availability, disabled incompatible references and persistence of multiple selections. |
| M11 | Exercise a reusable song, two recordings, multiple overlapping and repeated usages, gallery identification and saved usage filters. Global song tags must not become scene facts automatically. Verify export and restore of links and assets. Include or omit the soundtrack question by profile, hide it by rule, show the summary in Overview and retain the draft when switching to Free-form without the guided controls. |
| M12 | Calculate reviewed applicable required questions per context. Verify a zero denominator displays N/A and reviewed unknown differs from unanswered. Test queue resume, per-scene conflicts, selective retry and no unintended batch writes. |
| M12A | Complete the integrated review below. Verify preference scope, defaults, durability, validation and reset without changing native settings. |
| M13 | Test version-specific synthetic exports, unsupported rules, duplicate names, dry-run purity, explicit batch approval, original IDs, idempotency, backup and conflict-aware rollback. |
| M14 | Reject incompatible versions and stale instance, scene, file or revision. Apply only approved additions, preserve manual facts, test optional feedback export and run without Analyzer or network inference. |

## M12A.4a character identity and synchronization

1. On a guarded unextended Classic Stash library, open Characters and verify a performer with no scenes appears once. Inspect a performer across multiple scenes, change name, gender and portrait with global review, and verify both source and global views after reopening. Keep unrelated custom fields and all scene reviews.
2. In Guided and Free-form, adopt one or all native-only roster links and repeat Add from performer. Verify selection returns to the existing occurrence, with no second appearance and no automatically confirmed facts, roster answers or native tags. Make an outside association edit in Classic Stash and resolve the affected scene. Check a deleted performer separately from a missing scene association.
3. Identify an unknown in place and verify its local ID, timing, refs and reviews. Identify another unknown into an existing occurrence and explicitly resolve its conflicting answer and an invalid relationship. Check appearance links from before the merge. Verify two-step creation, an uncertain response and a failed scene link; resume the same identity without a second create.
4. Remove final sources for several tags. In Review, verify artwork, blank radios, no save or queue advancement while choices are unresolved, and both committed outcomes. A direct, rule, contextual or independent native owner must keep its link. Verify stale preview handling and read-back.
5. Open a saved contextual filter and compare orientation, participant count and same-character versus same-appearance witnesses. Duplicate or malformed documents must produce incomplete evidence without hiding valid scenes. Verify rules, question contexts and progress against the live native profile.
6. Exercise both themes, keyboard selection and focus, 1920×1080, 1440×900 and narrow viewports. Confirm tab recovery, restart, native performer export/import on the same development instance and the stopped backup boundary.

## M12A complete UI review

Run these journeys end to end using the same synthetic library. Record failures against the affected views and rerun after corrections.

- **Browse and return** — Open a saved search, page to a scene, play it, inspect a character and appearance, then return to the same results. Follow a tag through its category and All Tags. Verify one identity, consistent counts and meaningful breadcrumbs.
- **Tag and resume** — Enter from Dashboard, resume a queue item, switch between guided and free-form editing, review an inverse relationship and soundtrack usage, save and verify the updated queue, search results and dashboard. Exercise a failed save and draft recovery.
- **Identify and verify** — Resolve one unknown character and one unidentified usage through their galleries. Check the source scene, linked details, gallery counts and preserved IDs after restart.
- **Settings and presentation** — Change a display and browsing default. Verify scope, cancellation and reset. Review light and dark themes, typography, spacing, cards, terminology, dialogs, loading and feedback across all delivered views.
- **Usability and accessibility** — Walk the essential journeys with keyboard alone and review them manually with assistive technology. Check focus order, visible focus, accessible names, form errors, announcements, contrast, zoom, touch targets, responsive reflow and alternatives to color-only meaning. Test narrow, intermediate and desktop widths. Record actual environments and any untested combinations.
- **Performance** — Measure bounded candidate queries and client evaluation on 100, 1,000 and 5,000 lightweight synthetic metadata records. Record hardware, timings, requests, bytes and memory behavior for browsing, filtering, returning and repeated navigation. Compare with M4A and M9 measurements. Investigate unbounded growth, duplicate requests and full video downloads during metadata browsing. Report measurements without inventing performance thresholds.

Document remaining issues, severity and reproduction steps. Resolve blockers to daily use and review residual limitations before M13. Repeat applicable cross-view checks when M13 and M14 add their own routes.
