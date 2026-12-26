# M12A.5 implementation handover

Planning baseline: `28bc8e6` (accepted M12A.4a), official Stash v0.32.1 / `297623e8a`, app and database schema 86. This is a plan, not an implementation. Start only after approval and stop at each requested package gate.

| Read | Purpose | Dependency |
|---|---|---|
| [Implementation plan](IMPLEMENTATION-PLAN.md) | Architecture, status, package boundaries and shared contracts | Before any package |
| [Visual references](VISUAL-REFERENCES.md) | Exact prototype interactions, baseline comparisons and capture commands | Before editing each view |
| [M12A.5a — Songs](M12A.5a-SONGS.md) | Work collection, recording-centered detail and catalog safeguards | Accepted M12A.4a |
| [M12A.5b — Dashboard and queue](M12A.5b-DASHBOARD-QUEUE.md) | Actionable metrics, queue review and editor integration | 5a gate; reuses Unknown Songs and its evidence contract |
| [M12A.5c — Settings](M12A.5c-SETTINGS.md) | Server preferences and browser-local overrides | 5a/5b gates; wires their view defaults and dashboard sections |
| [M12A.5d — Integration and acceptance](M12A.5d-ACCEPTANCE.md) | Cross-view regression of A.5 only | 5a–5c gates |
| [Agent handoff](AGENT-HANDOFF.md) | Copyable start prompt and checkpoint template | At every pause or gate |

Read [AGENTS.md](../../../AGENTS.md), the current [roadmap](../../../ROADMAP.md), [progress](../../progress.md), [architecture](../../../ARCHITECTURE.md), [domain model](../../data-model.md), [persistence](../../persistence.md), [UI](../../ui.md), [Graphite design system](../../design-system.md), [soundtrack](../../soundtrack.md) and [acceptance](../../acceptance.md). The approved prototype and design specification are in `.dev/smx-m12a-codex-handover/` (not tracked); the visual document preserves the state map and reproduction steps. If that package is unavailable in a fresh checkout, retrieve it from the requester or an existing authorized dev workspace before accepting visual work.

No product or architectural decision requires a separate answer before beginning 5a. The proposed defaults and persistence contract are explicit in this handover; approval of the plan covers them. Do not start 5b, 5c, 5d, M12A.6 or M12B automatically.
