# Implementation plan and shared contracts

## What exists at M12A.4a

| Area | Already implemented | Partial or missing |
|---|---|---|
| Songs | `#songs` already shows one work per card with artwork, text search, archive toggle, Grid/List, size, paging and some history state. Dedicated song/recording URLs and matched usage rows exist. Catalog, images, archive/restore and transfer are durable. | Shared toolbar, A–Z/Z–A, applied filter/inspector, robust return from nested routes. Detail currently lists plain recording links, replaces song artwork with recording artwork on a child route, and opens an editor with every recording form. Whole-library usage scan blocks the collection load. Scope/reference and late-write checks need tightening where the UI moves them. |
| Scene soundtrack | `Soundtrack.svelte` has existing visual song→recording picker, stable local usage IDs, timeline, reviewed statuses and explicit suggestions. Unknown Songs groups by scene. | Do not redesign. Keep deep links working and match collection counts to the linked views. |
| Dashboard | Real profile evaluator, review rollups and context/pending links, queue resume and pending media cards. Validated but hardcoded `dashboard/config.ts`. | Stats lead; resume lacks media and exact queue-profile progress; no identification section; configuration not writable. Queue reads and evaluator scan coupled in UI. |
| Queue | One server queue, ordered IDs/profile/cursor; list switcher, selection/replace, resume, previous/skip, verified Save & next, guarded batch Organized. | Available and active work share one filter/list. No active-order management or explicit restart; queue and scene save failures share generic UI. No read-back recovery from a lost queue acknowledgment. |
| Settings | `Theme.svelte` supports Graphite/light; playground only can select light. Existing browser overrides `smx.nav.expanded`, `smx.scene.split`, per-view history and tab drafts. | No `#settings`, persistent preference contract or cross-view defaults. Adapter must be built and verified. |

## Sequence and integration contracts

1. **5a** finalizes song collection/detail routes and read evidence; keep fallback size 180/grid. Do not wait on preferences or create a private settings implementation.
2. **5b** uses the actual identification galleries and live evaluator; define five stable dashboard section IDs and their layout from the package spec. Consume built-in defaults until 5c. Keep the queue schema as v1. Do not introduce a second editor.
3. **5c** owns preference persistence and wiring. Replace default literals at named entry points, not the existing history, filters, recovery or queue records. Apply settings from loaded, verified state.
4. **5d** checks these changes together and documents evidence, never expands scope. This is neither the M12A.6 full-product review nor M12B.

### Data and writes

- One supported plugin, pure TypeScript core, typed generated GraphQL and existing on-demand helper. No core Stash patch, native DB access, separate process, external lookup, dependencies, or direct production access.
- The Stash native performer is the global character. Preserve `smx.performer.v1`, unique identified occurrence per performer per scene, local unknowns, scene-local occurrence/appearance/assignment/review IDs, authoritative native gender and verified native tag/performer ownership decisions. Keep canonical question IDs and typed contexts. Dashboard and queue are read consumers unless an existing explicit save or Organized action is invoked.
- `Scene`, `Registry`, `Song`, `Recording`, `SongUsage` in `src/core/model.ts` are normative; v1 scene/registry/archive formats remain. Artwork uses current normalized PNG storage; local link/usage changes remain reviewed scene edits. Global changes cannot project tags into scenes.
- Settings use an independent row in the **existing helper** with independent compare-and-swap, via `runPluginOperation`; no `configurePlugin` writes. M1 demonstrated full settings-map replacement and stale-writer loss there. Row 6 is unclaimed at baseline (verify before implementation). The preference document carries no scene data, rules, saved searches, or draft copies. See 5c for exact fields.
- Cross-record atomicity is unavailable. A verified scene save is final even when queue advancement fails; reconcile queue separately. Archive/import checks cannot lock native scenes; reread, fail closed for visible drift, document the residual race.
- Use supported bounded reads (existing 40-scene pages, stop on cancellation, handle repeat/count drift). Index by ID locally once per snapshot rather than scan all catalog records for every card or ref. Do not add a background index, unbounded concurrent calls or aggressive polling. Defer performance benchmarks across the entire product to A.6.

### UI and verification

Use the approved state map in [Visual references](VISUAL-REFERENCES.md), not approximated layouts or embedded prototype code. Use shared primitives (`Toolbar`, `Workspace`, `MediaGrid`, `Card`, `Picture`/`Cover`, `Review`, `Confirm`, `Notice`, `Breadcrumbs`, `TaggingSplit`). Keep `Classic Stash`, scoped tokens, keyboard focus, separate draft/applied state and load/missing/incomplete/error/conflict distinctions. A failing read must not become an empty collection, zero progress, or permission to write.

Use the repo's npm/uv env from [dev-environment](../../dev-environment.md). Shared command matrix is in [5d](M12A.5d-ACCEPTANCE.md#verification-commands); each package names the subset to run. Report results and limitations in `docs/progress.md`, record screenshots (1920×1080, 1440×900, narrow, both themes), checkpoint and stop. No unchecked “passed” assertions.

### Risks and stop conditions

| Risk | Required mitigation / escalation |
|---|---|
| Persisted draft versus changed queue/settings/profile | Local draft still uses `draft.ts` baseline and rules revision; never silently migrate or delete it. Ask before changing the persistence shape or existing resume/migration policy. |
| Queue network failure after a scene save | Verified scene / unknown queue are separate states. Read expected queue result before offering explicit advance-only retry. Do not resubmit scene mutations. |
| Bad or foreign documents / unsupported Stash behavior | Classify incomplete, preserve raw data, block unsafe catalog or settings writes. If the supported helper cannot uphold durability, permissions or revision isolation, stop with probe evidence; no new backend or local fallback. |
| Prototype controls or fake metrics have no live equivalent | Follow explicit deviations in visual map. Do not infer metrics, usage timing, absent subjects or completion. Request approval only for a material new storage/entity, change in semantics, or a gap that cannot be met with validated data. |
| Existing/new changes outside this task | Recheck HEAD and dirty files on entry. Preserve unfamiliar work and pinned schema. No auto-commit, deployment to personal Stash, M12A.6, M12B, Analyzer, search expansion, new global identities, unrelated redesign. |
