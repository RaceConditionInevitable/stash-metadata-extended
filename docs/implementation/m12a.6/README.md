# M12A.6 implementation handover

This directory records the approved frontend direction and implementation briefs. **M12A.6a is complete and accepted (29 December 2026); M12A.6b is complete and accepted (30 December 2026); M12A.6b.1 signature Tabs is complete and accepted (30 December 2026, `50daf79`), with the collapsed rail Tooltip blocked and native titles retained; M12A.6c is complete and accepted.** The approved simplified Bits UI SearchChoice checkpoint is `04c7237` on `m12a6a-searchchoice-simplification` (integrated into `main`). The original custom baseline (`d6476db`), original trial (`147358b`) and independent review remain preserved as historical evidence. Original investigation baseline `631422c`; accepted foundations baseline `3c16533`; accepted Tabs baseline `50daf79`; official Stash v0.32.1 / `297623e8a`, app/database schema 86.

| Read | Purpose |
|---|---|
| [Implementation plan and gates](IMPLEMENTATION-PLAN.md) | Architecture, package dependencies, invariant boundaries and shared commands |
| [Visual and interaction conventions](VISUAL-CONVENTIONS.md) | Exact roles, state distinctions, layout and agent discretion |
| [Visual reference index](VISUAL-REFERENCES.md) | Approved prototype, tracked baseline images, local live capture requirements |
| [Storybook acceptance](STORYBOOK-ACCEPTANCE.md) | Canonical references, fixture use and local visual regression |
| [SearchChoice contract](../../search-choice.md) | Approved simplified SearchChoice state ownership, interaction, focus and dismissal contract |
| [Third-party notices](../../../THIRD_PARTY_NOTICES.md) | Distributed runtime dependency license notices, including adopted Bits UI tree |
| [6a — Bits UI SearchChoice (completed)](M12A.6a-SEARCHCHOICE.md) | Historical proof-of-concept brief; superseded by approved simplified implementation |
| [6a — Independent review](M12A.6a-INDEPENDENT-REVIEW.md) | Historical trial review and comparison that led to alternative B adoption |
| [6b — CSS architecture, visual foundations and shared controls](M12A.6b-FOUNDATIONS.md) | Shared CSS architecture, Graphite patterns and native control foundations (completed and accepted) |
| [6b.1 — Selective Bits UI expansion](M12A.6b.1-BITS.md) | Completed and accepted (`50daf79`); signature Tabs adopted and collapsed-rail Tooltip blocked by focused-overlay Escape check |
| [6c — Shared media and layout consolidation](M12A.6c-MEDIA-LAYOUT.md) | Complete and accepted; media wells, collections and detail/inspector composition |
| [6d — Complex workflow usability consolidation](M12A.6d-WORKFLOWS.md) | Contextual search, assignments, tagging and detail applications |
| [6e — Integrated regression and acceptance](M12A.6e-ACCEPTANCE.md) | Final Stash, accessibility, performance and evidence gate |
| [Agent handoff](AGENT-HANDOFF.md) | Copyable first prompt and checkpoint template |

Read [AGENTS.md](../../../AGENTS.md), [README](../../../README.md), [roadmap](../../../ROADMAP.md), [progress](../../progress.md), [architecture](../../../ARCHITECTURE.md), [data model](../../data-model.md), [design system](../../design-system.md), [UI](../../ui.md), [SearchChoice contract](../../search-choice.md), [acceptance](../../acceptance.md) and [third-party notices](../../../THIRD_PARTY_NOTICES.md). The approved V3 prototype lives in the local `.dev/smx-m12a-codex-handover/` directory; observable requirements and tracked evidence here make the handover independent of the external conversation. If the original is missing, use the tracked evidence to start; obtain the approved handover from the requester or an authorized local copy before visual sign-off where the screenshots do not show the required interaction. The dependency order remains **6b → 6b.1 → 6c → 6d → 6e**. M12A.6b.1 is complete and accepted; its signature Tabs are adopted and its collapsed-rail Tooltip failed the bounded Escape check and was not shipped. M12A.6c is complete and accepted; M12A.6d has not started.
