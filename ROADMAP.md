# Roadmap — gated milestones

Each milestone ends with actual tests, documented limitations and a review. No production writes or installs until user explicitly requests deployment after migration validation. Build vertical slices, not all features at once. Fixtures can evolve additively without altering original catalog.

SMX is the primary interface for daily browsing, playback, tagging and review. It runs as a standard Stash plugin. Classic Stash stays one explicit action away for administration, scanning, file management and fallback. The [UI contract](docs/ui.md) defines the routes, views, actions, persistence and Playwright journeys for each UI gate. The [acceptance checklist](docs/acceptance.md) adds required domain, integration and regression tests. Both are part of the gates below.

Apply the [SMX design system](docs/design-system.md) and [visual references](docs/ui-reference/README.md) to M3A and every subsequent UI gate, including browser review and accessibility checks.

## Completed and approved through M6

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| M0A Development infrastructure | uv project/lock, official Stash binary, isolated CLI, synthetic native fixtures | setup/start/status/seed/backup/stop/reset tested; verified loopback and paths; restart survives; no production access; safeguards tested |
| M0B Plugin shell | Svelte 5/TS/Vite build, deploy/watch, alternate entry, classic fallback | plugin loads on v0.32.1, assets/navigation work, no extra runtime process, Playwright smoke passes |
| M1 API/persistence feasibility | typed adapter, exact schema, persistence/asset experiments | round-trip scene/tag fields and unrelated fields, restart/backup, conflict behavior, registry and image feasibility matrix; stop if blocked |
| M2 Domain engine | versioned entities, slot definitions/assignments, validators, intervals, inverse templates | typed references, cardinality, symmetry/direction, inverse projection, explicit review states tested offline |
| M3 Synchronization | Native tag and performer projection, provenance, explicit change plans and conflict review | Two owners retain a tag. Preserve legacy and external links. Verify stale input, no-op, partial failure and recovery on disposable Stash. |
| [M3A UI foundation](docs/ui.md#m3a-ui-foundation) | Design tokens, shared controls, media and entity cards, tag components, navigation, forms, dialogs, feedback and development playground | Exercise shared states, both themes, keyboard and responsive layouts. Verify the playground is absent from the distributable plugin. |
| [M4 Categories and tags](docs/ui.md#m4-categories-and-tags) | Complete category browser and manager, All Tags, tag detail and editor, uncategorized-tag management | Verify every path has at least two category levels. Reject cycles and mixed children. Test primary and secondary deduplication, images, descriptions, explicit catalog mappings and safe reclassification. |
| [M4A Basic scene browser and playback](docs/ui.md#m4a-basic-scene-browser-and-playback) | Native scene list, thumbnails, optional inspection, text search, basic filters, ordering, pagination, scene detail and player | Find and play a synthetic scene inside SMX. Restore list state on return. Verify bounded reads and playback failure recovery. |
| [M5 Scene detail and characters](docs/ui.md#m5-scene-detail-and-characters) | Complete the M4A detail layout, native scene editing, character and appearance editing, reference images and extension points for contextual metadata, relationships and soundtrack | Unknowns stay local. Identification preserves references. Count distinct characters, verify restart and exercise capture or timestamp fallback. Preserve player and navigation state. |
| [M5A Character browser](docs/ui.md#m5a-character-browser) | Independent character and appearance browsing, details, unknown-character gallery, scene-scope tag search and native URL editing | Browse across scenes while preserving local identity. Resolve one unknown, retain all variants and verify gallery and scene agree. Verify reviewed tag and URL changes across restart. |
| [M6 Contextual assignments](docs/ui.md#m6-contextual-assignments) | One Relationships tab for scene and appearance assignments, multi-participant roles, directional and symmetric relationships, inverse views and timed events | Use tags without catalog mappings. Select multiple characters in one role. Edit or delete the same fact from either perspective. Verify repeatable events and native tag ownership after removal. |

See [progress](docs/progress.md) for the accepted implementations and measured limitations. The M0B shell and its placeholder routes remain the starting point. Later gates progressively replace their contents.

## Remaining milestones in dependency order

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| M7 Rules engine | Pure AST evaluator, diagnostic actions and validated configuration | Test unknown versus false, conflicts, cycles, non-destructive visibility, hard and soft rules and quantified contexts offline. |
| [M8 Guided and free-form editing](docs/ui.md#m8-guided-and-free-form-editing) | Guided questionnaire and free-form metadata editor sharing one draft, validation and review | Verify context deduplication, skip, resume, back, mode switching, retained hidden answers, diff and explicit save. |
| [M9 Contextual scene search](docs/ui.md#m9-contextual-scene-search) | Extend the M4A browser with contextual filters, roles, intervals, category queries and saved searches | Verify same-entity semantics, explicit negatives, safe candidate selection, exact pagination and durable saved filters reopening the same list. |
| [M10 Rule and profile editors](docs/ui.md#m10-rule-and-profile-editors) | Visual conditions and actions, ordered questions, preview and diagnostics | Round-trip valid configurations. Block invalid rules and preserve existing draft references. |
| [M11 Soundtrack](docs/ui.md#m11-soundtrack) | Song browser and detail, recording management, usage editor and unidentified-song gallery | Verify overlapping and repeated usages, identification without tag loss, catalog reuse, scene and search integration, export and durable restore. |
| [M12 Dashboard and tagging queue](docs/ui.md#m12-dashboard-and-tagging-queue) | Functional dashboard, completeness, resumable tagging queue and staged batch edits | Verify applicable denominators, unknown versus unanswered, progress after save, no unintended writes and per-scene conflict recovery. |
| [M12A Settings and complete UI review](docs/ui.md#m12a-settings-and-complete-ui-review) | SMX preferences and full daily-workflow review across all delivered views | Verify settings durability, integration, design consistency, usability, responsiveness, accessibility and measured performance. Resolve blocking defects before migration. |
| [M13 Migration](docs/ui.md#m13-migration) | Power Tagger and Tag Categories importer with mapping review, backups, dry run and rollback | Report unsupported rules. Preserve native IDs and tags. Verify idempotence, conflict-aware rollback and explicit batch approval. |
| [M14 Analyzer adapter](docs/ui.md#m14-analyzer-adapter) | Optional local proposal import, review and feedback export | Validate version and identity. Apply accepted suggestions only. Verify independent operation without Analyzer or remote inference. |

## Dependencies and review

Each milestone depends on acceptance of the preceding gate. Lettered milestones are required gates.

- Completed sequence — M0A → M0B → M1 → M2 → M3 → M3A → M4 → M4A → M5 → M5A → M6.
- Next sequence — M7 → M8 → M9 → M10 → M11 → M12 → M12A → M13 → M14.

M3 establishes the save and conflict contract before M3A supplies reusable presentation. M7 provides evaluation before M8 consumes validated profiles. M10 adds authoring. M2 reserves soundtrack identities. M11 enables soundtrack editing and the corresponding filters in the existing scene browser. M12A reviews the daily interface through M12. M13 and M14 retain their own integration gates.

Use the [approved persistence constraints](docs/persistence.md) and [scope decisions](docs/decisions.md). Verify the required server storage before accepting a dependent feature. If blocked, record evidence and options and stop. No silent storage substitution, deferred features or Stash administration.

At each gate run relevant unit tests, actual local integration/E2E when applicable, lint/typecheck and reproducible build. Record OS, Stash version, commands, actual pass/fail, screenshots if helpful, known risks, changed files and exact next prompt. Review Git diff and commit only after user review or explicit instruction.
