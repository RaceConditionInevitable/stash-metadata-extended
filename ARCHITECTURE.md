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
| [smx_dev.py](smx_dev.py) and [tests](tests/) | Guarded local CLI, offline tests and disposable browser probes. The npm and uv lockfiles pin dependencies. Builds and test data stay in `.dev/`. |
| [catalog](catalog/) and [fixtures](fixtures/) | Original assets and seed definitions, plus synthetic examples for validation. |

## Storage authorities

Stash owns media, playback, performers, native tag IDs, genre parents and scene links. SMX stores versioned scene and tag documents in native custom fields. The [helper](plugin/taxonomy.py) owns a separate category registry, pending operations and artwork. Native tags project confirmed contextual facts alongside direct and external links. A flat tag cannot identify its subject.

Rules and profiles are built in through M8. Browser storage supports preferences and draft recovery only. Future shared profiles, saved filters, songs and recordings require durable server storage. See [persistence](docs/persistence.md) and [synchronization](docs/synchronization.md).

## Release boundaries

Ship one versioned plugin with only required assets and a verified helper runtime. Test Stash upgrades in isolation and preserve Classic Stash when SMX is disabled. Production migration requires backup, dry run and rollback procedures. License selection and third-party notices remain open. The optional [Analyzer](docs/migration-and-analyzer.md) runs inference separately and supplies staged proposals.
