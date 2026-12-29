# Implementation plan and approval gates

## Architecture approved for implementation

| Layer | Responsibility |
|---|---|
| Visual foundations | M12A.6b establishes the shared CSS architecture and keeps `src/ui/shared/Theme.svelte` and app-scoped Graphite/light CSS as the single source of semantic colors, sizing and density. Incorporate the product-design collaborator's additional CSS architecture requirements before implementation. Document repeated visual intents; no second styling system. |
| Generic interaction | Prefer native buttons, links, select, checkbox, radio, input, textarea, details and existing `Field`, `Confirm`, `Notice`, `SearchChoice` and SMX composites. `SearchChoice` uses the approved simplified Bits UI Combobox implementation (checkpoint `04c7237`, pinned `bits-ui@2.24.4`); retain its [contract](../../search-choice.md) and architecture. Bits UI is an approved preferred foundation for suitable complex generic components; M12A.6b.1 evaluates only genuine tab panels, dropdown menus, popovers and tooltips case by case. Do not migrate all components. Public SMX component APIs remain stable where possible. |
| SMX composites | Strengthen `Card`, `MediaGrid`, `Cover`, `Portrait`/`Picture`, `Toolbar`, `Workspace`, `Breadcrumbs`, `ReferenceTree`, `Review`, `SlotEditor`, `Timeline` and `TaggingSplit` in place. Shared presentation accepts display data and emits typed intent. It does not own queries, validation, history or save decisions. |
| Workflows | Existing feature containers, `Shell`/routes and adapters still own data acquisition, staged changes and server operations. Keep pure `src/core/`, pinned adapters, the standard plugin and current deployment boundaries. |

Reuse before extraction. A repeated class or snippet is sufficient for styling alone. Extract a component when two real consumers need the same semantics, layout and affordances. Introducing a generic collection controller, form engine, route system, theme engine or service injection layer just for Storybook is outside scope.

## Dependency and approval map

```text
Accepted investigation ── 6a (complete, adopted simplified Bits UI) ── 6b CSS architecture/foundations ── 6b.1 selective Bits UI ── 6c ── 6d ── 6e
```

| Gate | Implementation handoff rule |
|---|---|
| **6a** | **Complete.** The simplified Bits UI SearchChoice at checkpoint `04c7237` was approved and integrated into `main` with pinned `bits-ui@2.24.4` and `@internationalized/date@3.8.1`. Preserve the approved single-owner selection/focus architecture, the [SearchChoice contract](../../search-choice.md), existing regression coverage and historical trial/baseline evidence (`147358b`, `d6476db`). Do not return to the original trial architecture or re-add its deferred focus/synchronization code. |
| **6b** | Establish CSS architecture and shared visual foundations using native controls and existing SMX composites before any further library expansion. Incorporate the product-design collaborator's additional CSS architecture requirements before implementation. Review computed sizes, palette parity, keyboard/assistive semantics and representative title/action/feedback patterns. Stop for approval before 6b.1. |
| **6b.1** | Only after accepted 6b, evaluate genuine tab panels, dropdown menus, popovers and tooltips individually as Bits UI candidates. Require per-component keyboard/focus, theme/density, viewport, accessibility, release artifact and license evidence; native controls remain preferred. No broad migration or additional component library. Stop for review before 6c. |
| **6b.1 → 6c** | Review shared media geometry, collection and detail/inspector patterns after accepted foundations. History, restoration, source/image policies and SearchChoice contract must remain intact. |
| **6c → 6d** | Review shared collection, media geometry and detail/inspector patterns before composing workflow screens. Preserve draft/application, role direction/cardinality, one scene draft and verified actions. |
| **6d → 6e** | Review integrated risk and residual issues before integrated testing. |
| **6e** | Approve the local visual baselines and accept the integrated real Stash journeys; review accessibility, performance and residual issues with evidence. Stop; M12B and production deploy require separate authorization. |

M12A.6a is already integrated; do not revert it to a custom selector. M12A.6b focuses on CSS architecture and shared controls, not library migration; M12A.6b.1 is the only gate that evaluates further Bits UI primitives, case by case. Do not mix later 6b/6b.1 work into unrelated packages. Each gate requires the user's acceptance before advancing. No commits unless requested.

## Invariants across all packages

- **Identity:** native performers are canonical; preserve optional `smx.performer.v1`, native `smx.tag.v1` and `smx.scene.v1`, one identified occurrence per performer per scene, distinct local unknowns, occurrence/appearance/usage IDs and role/assignment IDs. Keep explicit native profile create/link/merge/recovery; never turn a selection into an implicit performer create. Songs, recordings and local usages remain distinct. Preserve all 177 original SVGs, duplicate display names, explicit native mappings and arbitrary-depth category graph rules.
- **Evaluation:** preserve signature validation, typed roles and independent bounds, optional/ordered/duplicate/exclusive rules, timing, repeatability, direction and inverse views of one ID. Reuse existing assignment and perspective renderer and existing search/rule/questionnaire/completeness evaluators. Missing, invalid, reviewed unknown, none, N/A and unavailable evidence must stay distinguishable. No re-encoding a domain decision as an icon, label or display index.
- **Save and recovery:** retain one shared scene draft, confirmation and verified read-back, current draft revisions and guards, separate external/legacy/native ownership choices, unrelated native fields, lost-response/stale/partial recovery. Queue cursor advances only via the current verified paths; retry queue advancement never repeats a verified scene write. Batch stays per-scene reviewed Organized only, with successful items excluded from retry. Durable settings stay server-backed with revision verification; only existing local override/recovery/history behavior stays browser-local.
- **Platform:** one standard Stash plugin, typed supported GraphQL, current helper and plugin delivery. Release code/CSS live in the separate app document; Classic only receives `entry.js`. No direct internal DB writes, schema changes, Stash patches, asset URL widening, separate servers, global resets, dependency on Storybook or a CDN. No fixture/example data or playground route in release. All experiments use owned synthetic `.dev` labs on `127.0.0.1:9998`; stop on occupied port or unsafe/foreign paths, never stop other processes. Never touch production or the AMV Analyzer repository.

## Common verification commands

Run from repo root in the active package branch, using the existing lockfiles, Python 3.12/uv and Node 24, pinned browser, and [development setup](../../dev-environment.md). On Windows follow the repo's npm/Edge instructions. On this Linux setup, use the repo-local paths if present. Package documents name additional focused probes. Results from the investigation are a comparison point, not validation of later edits.

```sh
export PATH="$PWD/.dev/node/bin:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"
npm run check
node_modules/.bin/tsc -p tsconfig.json --noEmit
node_modules/.bin/tsc -p tsconfig.core.json --noEmit
npm test -- --maxWorkers=4
npm run build-storybook -- --output-dir .dev/run/m12a6-storybook
npm run build
git diff --check

# For real plugin acceptance: keep the normal instance stopped for disposable probes.
uv --no-cache run --locked smx-dev status
uv --no-cache run --locked smx-dev deploy
uv --no-cache run --locked smx-dev test
# Run named package probes serially with:
# uv --no-cache run --locked python -m <probe>
uv --no-cache run --locked smx-dev status
```

`smx-dev test` exercises loader, shell modes and gallery and may change which artifact is deployed; check its current behavior and ensure release is deployed again before collecting release evidence. Named probes need their guard/environment fixtures; don't run raw `npm run smoke` against an arbitrary library. Use `m1_probe.sandbox(probe_helper=False)` with schema/path checks for new real scenarios. For a Python test/harness change, also run the affected unittest/Ruff/mypy checks from the development guide.

At every gate record branch, exact base/current diff, commands and counts, theme/density/viewport/browser, captures, untested paths, failures/retries and current ownership/process status in [progress](../../progress.md); use the [handoff template](AGENT-HANDOFF.md). Do not change expected tests solely to hide a broken contract. Escalate a required schema/semantic/asset policy change rather than slipping it into UI work.
