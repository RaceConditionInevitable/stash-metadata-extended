# Architecture

## Boundaries

```mermaid
flowchart TD
  U[Svelte 5 standalone browser app] --> C[Pure TypeScript metadata engine]
  U --> A[Stash adapter / lifecycle]
  C --> P[Persistence interface]
  P --> A
  A --> G[Stash GraphQL and supported plugin APIs]
  G --> S[(Stash native database and media)]
  P -. M1 feasibility .-> R[Plugin-managed registry and image storage]
  X[Optional local AMV Analyzer] -. versioned proposals .-> U
```

Same-origin plugin frontend where supported; no new long-running production server. The browser does no ML inference. The alternative UI focuses on media browsing, playback, metadata, questionnaires and filtering, with classic Stash available for scanning/admin. Prefer a dedicated SMX entry/navigation path and isolated mount rather than globally replacing native routes. Investigate StashUI as a reference, but verify exact behavior against installed version. Do not assume hash routing, module scripts or dynamic chunks are accepted until tested.

## Frontend delivery

The approved M0B shell hosts SMX in a separate same-origin plugin document. The [UI contract](docs/ui.md) extends its fragment navigation while preserving the explicit Classic Stash exit. M3A supplies reusable presentation components. M4A owns the scene list and player, M5 extends scene detail, and M9 adds advanced search to the same list. Guided and free-form editors share a staged draft and the same domain validation and save contract. These are delivery responsibilities within the existing boundaries. The [roadmap](ROADMAP.md) defines when they become available.

## Proposed source layout (create during milestones)

```
src/core/{entities,assignments,categories,relationships,rules,questionnaires,validation,synchronization,search}/
src/adapters/{stash,persistence,analyzer}/
src/ui/{components,layouts,pages,editors,questionnaire,state}/
src/plugin/{bootstrap.ts,navigation.ts,lifecycle.ts}
plugin/                 # manifest/build template
scripts/                # uv tooling + supplied validator
smx_dev/                # Python CLI package (M0A)
tests/{unit,integration,e2e}/
fixtures/               # synthetic data, no production media
catalog/                # immutable original assets + seed definitions
.dev/                   # disposable local server and generated data
```

Strict TypeScript and Zod runtime validation; GraphQL Code Generator from pinned schema; Vite build with deterministic asset handling. Svelte state is UI/draft state; core functions are pure and independent. IndexedDB is a disposable cache only, keyed by instance/schema/revision. Runtime uses no Node server or Vite process. npm lockfile and uv.lock committed once generated. Keep source and compiled artifacts separate; production package only includes needed assets and any verified helper.

## Interfaces

Use typed repositories (`SceneRepository`, `TagRepository`, `RegistryRepository`, `AssetRepository`) that read validated snapshots and write only explicit change sets. Stash adapter handles auth, API errors even on HTTP 200, pagination, missing/deleted IDs, schema compatibility and verified write semantics. Domain objects use tagged entity references; never route by display name. Core returns structured diagnostics with severity, code and affected entity/question/assignment. UI renders staged state and explicit diffs. Future persistence providers may change without changing core or UI semantics.

## Storage authorities
Native Stash: scene files, playback, performers, native tag IDs/parent relationships, scene-tag/performer links. SMX: contextual scene document, tag definition extension, category membership, registry records, rule/profile definitions. Native tags are a projection for compatibility, not proof of any contextual relationship. Browser data is not authoritative. Song/recording/global catalog records must be server-persistent. See persistence and synchronization docs for details.

## Release strategy
One versioned plugin, no automatic production writes or migrations; backup/export, dry-run and rollback guidance. Support pinned v0.32.1 first, test future releases in isolated environments. Keep classic Stash functional even if SMX is disabled. Publish license/third-party notices after user determines project license; no copied code in handover.
