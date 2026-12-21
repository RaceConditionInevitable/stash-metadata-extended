# Roadmap — gated milestones

Each milestone delivers a tested feature and ends with review. Lettered milestones are required. The [UI journeys](docs/ui.md), [acceptance checks](docs/acceptance.md), [Graphite design system](docs/design-system.md) and [visual references](docs/ui-reference/README.md) define the gates. Fixtures can expand while the original catalog remains unchanged. Production installation and writes require validated migration and explicit deployment authorization.

## Completed and approved through M11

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
| M7 Rules engine | Pure AST evaluator, diagnostic actions and validated configuration | Test unknown versus false, conflicts, cycles, non-destructive visibility, hard and soft rules and quantified contexts offline. |
| [M8 Guided and free-form editing](docs/ui.md#m8-guided-and-free-form-editing) | Guided questionnaire and free-form metadata editor sharing one draft, validation and review | Verify context deduplication, skip, resume, back, mode switching, retained hidden answers, diff and explicit save. |
| [M9 Contextual scene search](docs/ui.md#m9-contextual-scene-search) | Extend the M4A browser with contextual filters, roles, intervals, category queries and saved searches | Verify same-entity semantics, explicit negatives, safe candidate selection, exact pagination and durable saved filters reopening the same list. |
| [M10 Rule and profile editors](docs/ui.md#m10-rule-and-profile-editors) | Ground and profile-specific rules, unconditional or conditional actions, category constraints, shared artwork tree, ordered questions and diagnostic previews | Round-trip valid configurations and profile memberships. Block invalid references, derivation cycles and hard limit violations. Verify compatible tree selection and preserved draft answers. |
| [M11 Soundtrack](docs/ui.md#m11-soundtrack) | Song browser and detail, recording management, usage editor and unidentified-song gallery | Verify overlapping and repeated usages, identification without tag loss, catalog reuse, scene and search integration, export and durable restore. |

[Verification history](docs/progress.md) records results, platform coverage and remaining limitations.

## Remaining milestones in dependency order

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| [M12 Dashboard and tagging queue](docs/ui.md#m12-dashboard-and-tagging-queue) | Functional dashboard, completeness, resumable tagging queue and staged batch edits | Verify applicable denominators, unknown versus unanswered, progress after save, no unintended writes and per-scene conflict recovery. |
| [M12A Settings and complete UI review](docs/ui.md#m12a-settings-and-complete-ui-review) | SMX preferences and full daily-workflow review across all delivered views | Verify settings durability, integration, design consistency, usability, responsiveness, accessibility and measured performance. Resolve blocking defects before migration. |
| [M13 Migration](docs/ui.md#m13-migration) | Power Tagger and Tag Categories importer with mapping review, backups, dry run and rollback | Report unsupported rules. Preserve native IDs and tags. Verify idempotence, conflict-aware rollback and explicit batch approval. |
| [M14 Analyzer adapter](docs/ui.md#m14-analyzer-adapter) | Optional local proposal import, review and feedback export | Validate version and identity. Apply accepted suggestions only. Verify independent operation without Analyzer or remote inference. |

## Dependencies and review

Each row depends on acceptance of the preceding milestone. M3 defines the shared save contract. M10 adds authoring to the M8 tagging workflow. M11 extends M2 soundtrack identities and M9 search. M12A reviews the complete daily workflow before migration and Analyzer integration.

Each gate verifies [storage feasibility](docs/persistence.md) and [scope](docs/decisions.md). An unsupported capability blocks dependent work pending review. Evidence includes relevant unit and isolated integration tests, lint and type checks, reproducible builds, environment, commands, results, changed files, limitations and next steps. UI gates include browser review. Commits require diff review and authorization.
