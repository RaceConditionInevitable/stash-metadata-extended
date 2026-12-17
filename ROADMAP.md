# Roadmap — gated milestones

Each milestone ends with actual tests, documented limitations and a review. No production writes or installs until user explicitly requests deployment after migration validation. Build vertical slices, not all features at once. Fixtures can evolve additively without altering original catalog.

| Milestone | Deliverable | Acceptance gate |
|---|---|---|
| M0A Development infrastructure | uv project/lock, official Stash binary, isolated CLI, synthetic native fixtures | setup/start/status/seed/backup/stop/reset tested; verified loopback and paths; restart survives; no production access; safeguards tested |
| M0B Plugin shell | Svelte 5/TS/Vite build, deploy/watch, alternate entry, classic fallback | plugin loads on v0.32.1, assets/navigation work, no extra runtime process, Playwright smoke passes |
| M1 API/persistence feasibility | typed adapter, exact schema, persistence/asset experiments | round-trip scene/tag fields and unrelated fields, restart/backup, conflict behavior, registry and image feasibility matrix; stop if blocked |
| M2 Domain engine | versioned entities, slot definitions/assignments, validators, intervals, inverse templates | typed references, cardinality, symmetry/direction, inverse projection, explicit review states tested offline |
| M3 Synchronization | native tag/performer projection, provenance, external edits and conflict review | two owners retain tag; legacy/external preserved; stale save/partial failure tests, verified real dev persistence |
| M4 Categories | branch/leaf DAG, tag metadata, category manager/browser | every path >=2, cycle/mixed children reject, primary/secondary dedup, images/descriptions via proven adapter, original catalog seed mappings |
| M5 Character UI | scene detail, known/unknown cards, default and multiple appearances | unknown stays local; identify preserves references; distinct character counts; restart persistence and screenshot/timestamp capability |
| M6 Contextual assignments | slot editor, directional/symmetric relations and inverse display | one fact shown from both ends, edit/delete same ID, variable roles, native projection dedup, repeatable events |
| M7 Rules engine | pure AST evaluator, diagnostic actions, validated config | unknown vs false, conflict/cycle detection, show/hide non-destructive, hard/soft rules, quantified contexts |
| M8 Guided tagging | profile-driven questionnaire, staged draft, free-form correction | skip irrelevant questions, shared answers/dedup, resume/back, review diff, explicit save, no soundtrack stub misrepresented |
| M9 Search and browser | same-appearance/character and role queries, category filters | no cross-character false positives, prefilter safe superset, negatives explicit, pagination exact, saved filters persistence |
| M10 Rule/profile editors | visual conditions/actions and ordered questions | round-trip configs, preview diagnostics, invalid rules blocked, profile edits preserve draft references |
| M11 Soundtrack | song/recording/usage registry and UI, unknown songs | multiple/repeated/overlapping songs, identify unknown without tag loss, catalog reuse, verified durable storage |
| M12 Completeness/batch | review states, queue, batch staged edits | applicable denominator, unknown vs unanswered, no unintended writes, resumable and per-scene conflicts |
| M13 Migration | importer for Power Tagger / Tag Categories, backups/dry run | unsupported rules reported, original IDs preserved, no tag loss, idempotent and rollback tests; manual approval |
| M14 Analyzer adapter | optional staged proposal import/export, feedback | version/identity validation, accepted suggestions only, works without analyzer, no remote inference |

Dependencies: M0A→M0B→M1→M2→M3→M4→M5→M6→M7→M8→M9→M10→M11→M12→M13→M14. Domain entities for songs reserved in M2; no song registry UI until M11. M8 can use placeholder navigation for future soundtrack but must not claim persistence. Deferred features listed in docs/decisions.md must not enter current milestones. M1 can require revised storage decision before later stages; do not silently proceed.

At each gate run relevant unit tests, actual local integration/E2E when applicable, lint/typecheck and reproducible build. Record OS, Stash version, commands, actual pass/fail, screenshots if helpful, known risks, changed files and exact next prompt. Review Git diff and commit only after user review or explicit instruction.
