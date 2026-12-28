# Roadmap — gated milestones

Each milestone delivers a tested feature and ends with review. Lettered milestones are required unless explicitly marked as deferred or optional. M12A has separate review gates for each work package. The [UI journeys](docs/ui.md), [acceptance checks](docs/acceptance.md), [Graphite design system](docs/design-system.md) and [visual references](docs/ui-reference/README.md) define the gates. Fixtures can expand while the original catalog remains unchanged. Production installation and writes require validated migration and explicit deployment authorization.

## Approved milestones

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
| [M12 Dashboard and tagging queue](docs/ui.md#m12-dashboard-and-tagging-queue) | Functional dashboard, completeness, resumable tagging queue and staged batch edits | Verify applicable denominators, unknown versus unanswered, progress after save, no unintended writes and per-scene conflict recovery. |
| M12A.1 Shared foundations and collections | Shared visual/tree taxonomy, canonical selections, flat All Tags and category navigation, collection return state, slot and timeline interfaces | Verified keyboard/navigation/search/filter restoration, five-level secondary paths, same-name canonical IDs, browse/inspect/play and responsive screenshots. Accepted 22 December 2026. |
| M12A.2 Tagging workspace and assignments | Shared guided/free-form draft, resizable player split, visual roster, timeline, independently bounded assignment roles and soundtrack usage cards | Verified mixed cardinality, local identity, native projection, timing, shared draft and verified queue advancement. Accepted 23 December 2026. |
| M12A.3 Filtering and match explanation | Native and contextual visual search, separate draft/applied criteria, exact evaluator evidence, Save search and Load Search | Verified scoped matching, reviewed absence, native selection, recording filters, match explanations, panel/list restoration and saved filter reuse across restart. Accepted 23 December 2026. |
| M12A.4 Administration and per-tag editing | Separate Profiles, Questions and Rules collections, independent reusable questions, shared taxonomy sources, structured IF–THEN authoring with real diagnostics, individual tag signature and default/per-role language editors | Verified unused and duplicate questions, attach/detach/reorder by stable ID, shared dependencies, real diagnostics, mixed role cardinalities and participant perspectives, malformed token validation, compatible serialization and import/export, reviewed changes and preserved native projection. |
| M12A.4a Character identity and synchronization integrity | Canonical native character profiles and optional performer extension, unique scene occurrences, unified roster adoption, reviewed identification and merge, and mandatory final native tag choices | Verified full native library inclusion, native profile round-trip, coexistence with an unextended Classic Stash library, reference-preserving merges, conservative drift handling and both verified tag decisions. Accepted 26 December 2026. |
| [M12A.5 Songs, dashboard, queue and preferences](docs/implementation/m12a.5/README.md) | Song/recording details and links, actionable Dashboard, durable queue and verified preferences | Completed. Guarded integration covered resume and save-next, batch retry, preference scope/defaults/cancel/save/reset and reload/restart without changing native settings. |

[Verification history](docs/progress.md) records results, platform coverage and remaining limitations.

## Remaining M12A work packages in dependency order

The approved M12A design and handover are in `.dev/smx-m12a-codex-handover/` (`SMX-M12A-DESIGN-SPEC.md`, `CODEX-M12A-HANDOVER.md`). Each work package ends with its own acceptance gate, including actual plugin screenshots at both desktop sizes and a narrow viewport. Advance only after user approval. Preserve existing routes, IDs, persistence, synchronization and rule semantics throughout.

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| [M12A.6a Bits UI SearchChoice trial](docs/implementation/m12a.6/M12A.6a-SEARCHCHOICE.md) | Approved bounded experiment on a disposable branch; no permanent adoption decision | Compare existing custom implementation and pinned Combobox candidate in Storybook and guarded Stash. Review focus, rich options, bounded reads, semantic parity and raw/gzip artifacts; explicit go/no-go before any rollout. |
| [M12A.6b Visual foundations and shared controls](docs/implementation/m12a.6/M12A.6b-FOUNDATIONS.md) | Graphite interaction states, typography, actions, focus and fields | Review variants and their production use in both themes and densities; no dependency on 6a adoption. |
| [M12A.6c Shared media and layout](docs/implementation/m12a.6/M12A.6c-MEDIA-LAYOUT.md) | Media wells, collection hierarchy, inspectors and detail/review composition | Review real ratios, selection/open/inspect, fallback, viewport/dock and exact return-state restoration. Requires 6b acceptance. |
| [M12A.6d Complex workflow usability](docs/implementation/m12a.6/M12A.6d-WORKFLOWS.md) | Contextual query focus, role/cardinality presentation, guided/free-form hierarchy and detail application | Review real query draft/application and match evidence, true directional cues, one scene draft and verified existing actions. Requires 6b/6c acceptance. |
| [M12A.6e Integrated regression and acceptance](docs/implementation/m12a.6/M12A.6e-ACCEPTANCE.md) | Full daily-workflow review, Storybook visual baseline, accessibility, responsive layouts and measured performance | Complete [M12A acceptance journeys](docs/acceptance.md#m12a-complete-ui-review) with real guarded Stash, both themes, 1920×1080/1440×900/narrow, Classic Stash exit, explicit review/persistence and preservation of unrelated native fields/configuration. Resolve blocking defects and obtain final acceptance. |

The approved M12A.6 direction is recorded in the [implementation handover](docs/implementation/m12a.6/README.md); packages 6a–6e are not implemented. 6b–6e remain independent of the 6a adoption decision. The 6d plan includes the M12A.2 follow-ups on hierarchy, participant images and direction, M12A.4 wording in assignment overviews, and guided workspace placement.

## Subsequent planned milestones

These milestones follow M12A.6 acceptance. Revisit their sequencing after the integrated UI review. Analyzer integration is an optional stretch milestone beyond the MVP.

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| M12B Incremental re-review | Per-question and applicable entity/context coverage and versioning, newly eligible or uncovered items, targeted review queue and neutral review status | Verify that changes to questions, rules and eligible tags identify only newly uncovered work. Preserve confirmed answers and reviewed exclusions. Exercise targeted re-review, durable coverage, version compatibility and explicit migration if needed. No intrusive warnings. |
| [M13 Migration](docs/ui.md#m13-migration) | Power Tagger and Tag Categories importer with mapping review, backups, dry run and rollback | Report unsupported rules. Preserve native IDs and tags. Verify idempotence, conflict-aware rollback and explicit batch approval. |
| [M14 Analyzer adapter](docs/ui.md#m14-analyzer-adapter) (optional stretch) | Optional local proposal import, review and feedback export | Validate version and identity. Apply accepted suggestions only. Verify independent operation without Analyzer or remote inference. |

## Deferred future work

Define scope and sequencing in a separate review after M12A acceptance.

- Independently scoped and quantified contextual search groups, extending the single-scope evaluator without weakening same-entity or reviewed-absence semantics.
- Broader batch metadata operations, full theme editing, recognition integrations and advanced timeline/waveform features.

## Dependencies and review

Milestones and M12A work packages depend on acceptance of their predecessors in the agreed dependency order. M3 defines the shared save contract. M10 adds authoring to the M8 tagging workflow. M11 extends M2 soundtrack identities and M9 search. M12A.6 completes the daily-workflow review before subsequent milestones. M12B addresses incremental re-review, and migration and optional Analyzer work retain their own acceptance gates.

Each gate verifies [storage feasibility](docs/persistence.md) and [scope](docs/decisions.md). An unsupported capability blocks dependent work pending review. Evidence includes relevant unit and isolated integration tests, lint and type checks, reproducible builds, environment, commands, results, changed files, limitations and next steps. UI gates include browser review. Commits require diff review and authorization.
