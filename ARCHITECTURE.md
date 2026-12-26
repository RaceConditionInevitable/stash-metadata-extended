# Architecture

SMX runs in a separate same-origin document served by the standard Stash plugin loader. Classic Stash remains available for scanning, administration and file management.

```mermaid
flowchart TD
  U[Svelte 5 plugin UI] --> C[Pure TypeScript metadata engine]
  U --> A[Stash adapters]
  A --> G[Stash GraphQL]
  G --> S[(Stash native database and media)]
  G -->|runPluginOperation| H[On-demand SMX helper]
  H --> R[(SMX registry and artwork)]
  X[Optional local AMV Analyzer] -. planned proposals .-> U
```

## Frontend delivery

| Location | Responsibility |
|---|---|
| [plugin](plugin/) and [src/plugin](src/plugin/) | Manifest, relative Vite assets, Classic Stash entry, lifecycle and [fragment routes](docs/ui.md). Runtime requires neither Node nor a Vite server. |
| [src/ui](src/ui/) | Svelte 5 views and [Graphite components](docs/design-system.md). Guided and free-form modes share a staged draft, validation, review and explicit save. |
| [src/core](src/core/) | Pure TypeScript models, typed entity references, Zod validation, rule diagnostics, change plans and projections. Independent of Svelte, the DOM and storage providers. |
| [src/adapters/stash](src/adapters/stash/) | Same-origin authentication, generated GraphQL types, pinned schema checks, bounded pagination, missing IDs, HTTP and GraphQL errors, validated snapshots and verified writes. |
| [smx_dev.py](scripts/smx_dev.py) and [tests](tests/) | Guarded local CLI, offline tests and disposable browser probes. The npm and uv lockfiles pin dependencies. Builds and test data stay in `.dev/`. |
| [catalog](catalog/) and [fixtures](fixtures/) | Original assets and seed definitions, plus synthetic examples for validation. |

## Storage authorities

Stash owns media, playback, performers, native tag IDs, genre parents and scene links. SMX extends suitable native entities in versioned custom fields. The [helper](plugin/taxonomy.py) owns the separate category registry, pending operations, artwork, saved searches, shared rule/profile configurations, the song and recording catalog and the resumable tagging queue. Native tags project confirmed contextual facts alongside direct and external links. A flat tag cannot identify its subject.

In SMX, a native performer is the global fictional character. The native ID identifies the character, and the native profile owns its name, aliases, gender, description, portrait and general tags. The optional `smx.performer.v1` extension adds a scoped, versioned storage boundary for future SMX-only fields; there is no separate character database. `smx.scene.v1` holds stable occurrence IDs, at most one identified occurrence per performer in each scene, plus local unknowns, appearances, assignments and reviews. Global character detail aggregates occurrences from scene documents. Performer profile changes and scene changes use separate reviewed writes. See [field ownership and identity](docs/data-model.md#character-identity-and-field-ownership).

M10 saves shared rule and profile configurations with stable question IDs and independent revision checks, retaining Quick and Detailed as initial profiles. Ground rules validate scene edits, while profile rules are evaluated for the selected tagging profile. Browser storage supports preferences and draft recovery only. M11 stores reusable songs and recordings in an independently revision-checked helper registry row, with scene-local usages in the scene document. Global catalog tags are suggestions for usage tagging. The optional soundtrack question uses the existing profile and rule system. M12 derives dashboard completeness from applicable reviewed question/context pairs and stores queue membership, profile and cursor in an independently revision-checked helper registry row. The validated dashboard section configuration defines the initial layout. Batch edits remain staged until individually approved and verified. See [persistence](docs/persistence.md) and [synchronization](docs/synchronization.md).

## Release boundaries

Ship one versioned plugin with only required assets and a verified helper runtime. Test Stash upgrades in isolation and preserve Classic Stash when SMX is disabled. Production migration requires backup, dry run and rollback procedures. License selection and third-party notices remain open. The optional [Analyzer](docs/migration-and-analyzer.md) runs inference separately and supplies staged proposals.
