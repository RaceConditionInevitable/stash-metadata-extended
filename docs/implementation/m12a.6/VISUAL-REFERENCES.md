# Visual reference index and evidence protocol

**Design authority:** approved M12A V3 (`.dev/smx-m12a-codex-handover/SMX-M12A-DESIGN-SPEC.md`, `smx-m12a-prototype.html`, `CODEX-M12A-HANDOVER.md`), [Graphite](../../design-system.md), and the [implementation conventions](VISUAL-CONVENTIONS.md) in this handover. The V3 scene titles, artwork, simulated counts, data writes and full-size examples are illustrative. M12A.4a canonical identity and M12A.5 product workflows take precedence. Review current UI using the investigation captures as baseline; they document drift and are not pixel targets to copy. Compare intended structure, focus/path, proportions and action order.

## 6a — SearchChoice

| Reference | Reproduce / compare |
|---|---|
| [Custom SearchChoice Storybook](evidence/storybook-search-choice.webp) | `shared-searchchoice--static-options`: focus and open Song, then type, navigate and commit; compare pending and committed display explicitly. Run remote-loading story and the actual Scenes Filters story with equivalent fixtures. |
| [Actual Scenes search](evidence/plugin-search.webp), [V3 query](evidence/reference-search.webp) | In Scenes open Filters → native performer, type and pick with keyboard; in contextual view choose a local tag and remote Linked Performer, then add a condition. Select Song then `Any recording`. Reopen with saved/applied views. Test independent Apply and focus in dock/overlay. V3 establishes layout direction, not the current text option markup or result count. |
| [Actual portrait/role baseline](evidence/plugin-relationships.webp) | Use the approved character geometry and title/meta contrast for the optional row art; keep role and gallery options separate. The experiment should not alter this workflow. |

## 6b — Foundations

| Reference | Reproduce / compare |
|---|---|
| [Plugin contact sheet](evidence/plugin-contact.webp) | Compare Settings with global character detail and Administration → Profiles → Quick. Look at title focus width, field label positions, short action rows, spacing and feedback. Keep 6b title, action and feedback examples small enough to review together. |
| [Light and comfortable production Scenes story](evidence/storybook-scenes-light.webp) | Use production `Theme` with Dark/Light globals and compact/comfortable; compare 32/36px desktop baseline, then narrow/coarse 40px. Keep Graphite border/focus roles and dark/light values; do not copy Storybook canvas margins into the plugin. |

## 6c — Media and layout

| Reference | Reproduce / compare |
|---|---|
| [Plugin contact sheet](evidence/plugin-contact.webp), V3 §3 | Scenes, Characters, Categories, flat All Tags and Songs entry. Compare toolbar/wrap with applied filters, then Grid/List/size, Inspector → detail → Back. Keep square taxonomy media, long/duplicate names and layout-specific controls. |
| [Light recording detail](evidence/plugin-recording-light.webp), [M12A.5 visual map](../m12a.5/VISUAL-REFERENCES.md#songs-and-recordings) | Songs → Night Signal → Slowed in the integrated fixture (V3 equivalent: open work and select Slowed). Work and recordings keep square artwork; linked scenes keep landscape; group actions with their owner. |
| [Plugin narrow tagging](evidence/plugin-guided-narrow.webp), V3 §2 | Compare portrait vs reference-frame aspect and selected state; keep one timeline/player. For missing artwork or evidence, inspect production fallback and explicit failure. |

## 6d — Workflow compositions

| Workflow | Reference and action sequence |
|---|---|
| Contextual filtering | [V3 right workspace](evidence/reference-search.webp) vs [deployed](evidence/plugin-search.webp). Show a draft first with scope/quantifier/connective, then open a scoped operand, add, switch quick/contextual, Apply, and Inspect actual match evidence. V3 `Scenes` → Contextual search has illustrative applied results; live draft and applied must have independent labels/counts. |
| Roles and perspectives | [V3 relationships](evidence/reference-relationships.webp) vs [live Defeat](evidence/plugin-relationships.webp). Choose Victor/Defeated and inspect inverse; compare role headings, bounds, pronounced participants and reduced border nesting; follow verified [M6 fixtures](../../dev-environment.md#m6-contextual-assignments) for unary, group and mixed/custom. Only known orientation gets an arrow. |
| Guided/free-form | V3 §2 `tagging-appearance`, `tagging-deep-tree`, `tagging-relationship`; [live narrow](evidence/plugin-guided-narrow.webp). Open a scene from Guided Tagger or active queue, change mode, select an occurrence and variant, resize/seek, navigate a question, review without saving. Narrow: locate current task from scene top, return to player, and prove no second draft. |
| Details and configuration | V3 `tag-assignment-definition`, `tag-mixed-perspective`, `question-library`, `question-detail`, `profile`, `rule-diagnostics`; [plugin contact sheet](evidence/plugin-contact.webp). Check adjacent heading/action scopes, independent libraries, real category source dialog, rule diagnostics and staged review. |
| Settings, dashboard, queue and recordings | [A.5 visual map](../m12a.5/VISUAL-REFERENCES.md) for prototype vs earlier baseline, [A.6 recording](evidence/plugin-recording-light.webp) and [contact sheet](evidence/plugin-contact.webp) for current baseline. Use real resumed queue, linked recording scene list, dashboard context links and both verified/local preferences. Do not copy simulated metrics. |

## 6e — Integrated reference matrix

Preserve reference/baseline files and capture approved implementation states for: scene collection + contextual draft/applied + inspector; character/appearance and tag/category detail; Guided/Free-form/role editing/mode switch + review and blocker; Profiles/Questions/Rules; song/recording; Dashboard/Queue; Settings. Cover both desktop sizes (1920×1080, 1440×900), narrow 375×812 and both themes; include representative compact and comfortable, a breakpoint/dock comparison, keyboard focus, a permission/error/retry case and current selection. Each screen need not be repeated in every state; record matrix holes explicitly. Use actual Stash for integrated evidence and identify which screenshots are from Storybook.

```sh
# Existing reference capture (UI simulation only; offline, no deploy).
node .dev/smx-m12a-codex-handover/capture-reference.cjs .dev/run/m12a6-reference
```

For actual screenshots use the tested isolated lab and [common commands](IMPLEMENTATION-PLAN.md#common-verification-commands); [A.5 capture guide](../m12a.5/VISUAL-REFERENCES.md#reproduce-the-evidence) describes environment and safe lab setup. Do not re-run the old historical UI selector script as a substitute for inspecting the accepted baseline. Store new before/after screenshots in `.dev/run/m12a6-<letter>/` with readable names including view/state/theme/density/width; record commit, route/steps, fixture and browser/OS. Wait for requested app data and visible images, suppress animations for snapshots and note intentional focus/scroll. Only synthetic art and fixture data; keep credentials out of evidence. Existing local captures may be absent on another machine; the tracked screenshots above remain available. No hosted service.
