# SearchChoice contract

M12A.6a adopted the simplified Bits UI Combobox implementation at checkpoint `04c7237`. The original custom component (`d6476db`), trial (`147358b`) and design process are retained as historical evidence in [M12A.6a](implementation/m12a.6/M12A.6a-SEARCHCHOICE.md) and the [independent review](implementation/m12a.6/M12A.6a-INDEPENDENT-REVIEW.md). This page is the release contract for the adopted picker.

## Component seam and owners

`src/ui/shared/SearchChoice.svelte` is a presentational picker adapter with one caller-owned committed selection or an explicit add-only mode. It does not filter or evaluate search criteria, create Stash records, assign identities, mutate chips or apply filters.

| Prop/input | Owner and contract |
|---|---|
| `label`, `disabled`, `options` | Caller supplies a label, disabled state and optional static choices. Static filtering is case-insensitive substring matching on trimmed text. |
| `choose(choice)` | Called once for an enabled option activation with the original option object and stable `id`; duplicate display names never choose by label. The caller decides whether to update its draft, add a chip or close/retain anything else. |
| `selection` | Omit for **add-only** (native filter chip pickers): no committed field value is displayed; after a pick the pending search text clears while the caller keeps its chips. Pass `null` for an empty committed field. Pass `{id, name}` for a committed value. `id: ''` is a real option, not empty. |
| `onClear` | Optional explicit clear intent for a nonempty committed selection. The caller resets the related domain operands: Song clear also clears its Recording; Recording clear returns to `Any recording` while retaining the Song; contextual clear clears only the in-progress operand, not added conditions or applied filters. |
| `load(query, page, signal)` | Optional bounded remote source returning `{rows, count}`. Page size is 12, page is 1-based, requests start after a 180 ms debounce, and stale requests are aborted and ignored. Supplied rows are not filtered again. |
| `option` snippet | Optional caller-owned row content. The generic picker owns list semantics, selection/check state, highlighting and dismissal; callers own domain-specific presentation such as performer portrait/fallback and metadata. |
| Pending text | Typing changes only pending query text while open. Closing discards pending text and displays the committed option label on reopen. Native filter add-only searches clear pending text after activation without clearing chips. |

`Advanced.svelte` owns committed IDs for the contextual builder: linked performer/tag/category, Song, and the optional Recording sentinel. `FilterChoices.svelte` embeds the picker in add-only mode for native tags and native performers; selecting an option adds a chip by ID to the draft and leaving the search text never removes chips. `PerformerChoice.svelte` renders the performer portrait (safe local URL with generated fallback on missing URL or image load failure) and `Performer #id` distinguisher.

The empty-ID sentinel is encoded only inside the picker (`smx-choice:` prefix) because Bits UI reserves the empty string for no single selection. Query/GraphQL payloads always receive the original ID, including `''` for `Any recording`.

## Popup, keyboard and focus policy

- The popup is inline anchored, non-modal `Combobox.Content` using `strategy="fixed"`, collision padding 8 and viewport collision avoidance. It stays inside the current theme/modal scope without a body portal or scroll lock. Returned Floating UI wrapper props/styles are preserved; scoped styling only supplies width limits, layer and visual treatment.
- One DOM focus boundary (`.search`) owns dismissal for both listbox and footer controls. Leaving it closes immediately and aborts the current load or page request regardless of whether a request is pending. Late results never update closed state or move focus.
- Remote paging and Retry controls sit outside the listbox option markup as real buttons with status announcements (`Loading…`, `Cannot load choices.`, `No matches`). Tab from the input can reach them because Bits otherwise closes the input-level Tab gesture. Pointer interaction keeps input focus. A pager/retry action moves focus synchronously only to the adjacent surviving control (or back to the input when removing an error panel); asynchronous responses never restore or steal focus. `aria-disabled`/`tabindex` remove unavailable pager directions from the tab order without blurring a control on click.
- Escape is handled by Bits' documented content Escape hook to close the popup and retain/restore input focus. In a native `Confirm` dialog the first Escape closes the popup because Bits prevents the dialog's native cancel; the next trusted Escape cancels the native dialog and returns focus to its opener. No test-only cancel shim or window/document key handler exists.
- Disabled options are skipped by Bits keyboard navigation and rejected by selection. The picker stops propagation for pointer movement on disabled options so hover cannot create an invalid active descendant. The picker also prevents disabled hover/selection through scoped state; no global event handlers are installed.
- Clear is a dedicated button for committed nonempty selections. It focuses the input without reopening, closes pending state and invokes the caller's `onClear`; clearing pending text is never clearing the committed option.

## Adoption scope and next steps

Bits UI Combobox is the approved foundation for `SearchChoice`. The scoped integration code retained after simplification is limited to the functional value/open bindings, explicit empty-ID encoding, the input Tab path to footer controls, allowing focus on the picker's own footer inside the dismissal boundary, disabled-option hover/selection protection, Escape hook focus restore and preservation of Floating UI's returned styles. No other Bits UI primitive is approved by this adoption.

Further Bits UI components are considered selectively under M12A.6b.1 only after M12A.6b establishes shared CSS architecture and styling foundations. Native controls and existing SMX composites remain preferred. Dependency costs, licenses and release bundle effects are recorded in [progress](progress.md), the implementation handoff and [third-party notices](../THIRD_PARTY_NOTICES.md).
