# SMX project guide

SMX is a Stash plugin for browsing, playing and tagging AMV collections. Development uses a disposable Stash v0.32.1 instance and synthetic media.

| Goal | Start here |
|---|---|
| Try SMX locally | [Features and setup](README.md) · [Development and recovery](docs/dev-environment.md) |
| Understand the implementation | [Architecture](ARCHITECTURE.md) · [Scope](docs/decisions.md) · [Data model](docs/data-model.md) |
| Trace a save | [Storage](docs/persistence.md) · [Synchronization](docs/synchronization.md) |
| Work on the interface | [UI journeys](docs/ui.md) · [Graphite design system](docs/design-system.md) |
| Check delivery status | [Roadmap](ROADMAP.md) · [Verification history](docs/progress.md) · [Acceptance tests](docs/acceptance.md) |

Each milestone closes with verification and review. The development instance, production library and optional AMV Analyzer have separate data and lifecycles.
