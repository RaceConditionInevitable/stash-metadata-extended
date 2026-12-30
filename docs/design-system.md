# SMX design system — Graphite

Apply these rules alongside [UI journeys](ui.md) and [acceptance](acceptance.md) to M3A and every subsequent UI milestone. The [gallery](dev-environment.md#m3a-component-gallery) shows the implementation with synthetic data. The approved M3A design is documented here.

## Hierarchy and tokens

Give the available width to the media. Align the heading, count, toolbar and images on one left edge. Keep artwork square-cornered and flush with its label. Reserve surface changes and rules for hierarchy, focus and state. Avoid shadows, decorative gradients, pill buttons and containers around individual browsing items. Use line length limits for forms and prose.

Use the scoped variables and theme-scoped classes on `src/ui/shared/Theme.svelte`. Graphite (`dark`) is the default; the `light` variant overrides the same semantic roles. Verified instance preferences in `#settings` choose the active theme, density and desktop navigation and apply live only after Save; the playground colour selector remains a development-only preview. Use artwork colours only inside images.

### Shared CSS architecture

Styling has three ownership levels. Keep one source of truth; do not add a second reset, theme wrapper, token set, Tailwind or component-library styling system.

1. **Shared design tokens** live on the `.theme` root in `Theme.svelte`: existing palette and semantic state colours; `--text-*`/`--leading-*`/`--weight-*` typography; `--space-1` to `--space-6`; `--control` and `--control-mini`; borders, radii and focus ring; density-dependent `--gap`/`--control`; icon sizes; scene/portrait/square media ratios and list media height; shell and panel geometry. Extend existing semantic tokens rather than adding feature-local colour or size literals.
2. **Shared visual conventions** are `.smx-*` classes scoped inside `.theme`. Layout and headings use `smx-page`, `smx-page-head`, `smx-title-block`, `smx-title-row`, `smx-section-head`, `smx-page-title`, `smx-detail-title`, `smx-section-title`, `smx-subheading`, `smx-meta`, `smx-hint`, `smx-eyebrow`, `smx-numeric`, `smx-section`, `smx-section-divided`, `smx-panel` and `smx-actions`. Collections use `smx-toolbar`, `smx-applied` and `smx-pager` for the shared title/count → toolbar → applied state → content → navigation order. Forms use `smx-field`, `smx-label`, `smx-field-error`, `smx-form-row` and `smx-check`. Native controls default to secondary; share `data-primary`/`smx-button--primary`, `smx-button--secondary`, `smx-button--danger`, `smx-button--success`, `smx-button--compact`, `smx-icon-button` (`--compact`), `smx-button-link` (`--primary`) and `smx-action-link` across buttons and links. Surfaces and selectable rows use `smx-popup`, `smx-option` with `data-highlighted`/`data-selected` and `smx-option-check`; disclosures use `smx-disclosure`; feedback uses `smx-notice`/`smx-notice-marker`/`smx-notice-message` and `data-kind`; media wells use `smx-media-well` with `--scene`, `--portrait` or `--square`, fill contained `smx-picture` artwork, and compact inspector imagery uses `smx-inspector-art` with `--scene`, `--portrait` or `--square`; breadcrumbs, true tabs, current navigation and current steps use `smx-breadcrumbs`, `smx-tablist`/`smx-tab`, `smx-nav-item` and `smx-current-step`. The Bits UI `SearchChoice` consumes these shared label, popup, option, selected-check and compact-button conventions while keeping its own anchored geometry and focus behavior.
3. **Scoped component CSS** remains for genuinely component-specific needs: internal geometry, specialized positioning, timeline/lane layouts, relationship role arrangements, media/carousel dimensions, component-specific responsive behavior and interaction details. Do not promote those unique rules into global CSS merely to shorten a component.

Keep interaction states distinct: hover is transient edge/surface emphasis; keyboard focus is the 2px accent outline; highlighted popup options are transient; selected entities show a persistent check/marker plus scoped outline/state; pressed toggles use `aria-pressed` on the raised surface with accent border; current routes/steps use `aria-current` and a directional rule/marker; disabled reduces contrast and cannot activate; invalid adds danger border and inline text, not colour alone; loading/success/warning/error notices combine semantic roles, text and non-colour markers. Programmed heading focus (`tabindex="-1"`) uses a title-local accent underline and clears the fixed app bar via scroll margin, without adding headings to normal Tab order. Native and Bits UI controls share these definitions wherever equivalent.

Density is controlled by two semantic variables: **Compact** (default) uses a 12px media gap and 32px desktop controls; **Comfortable** uses a 16px media gap and 36px controls on fine-pointer desktop. Both preserve the 40px narrow/coarse minimum control height, 48px narrow header, stacked workspace breakpoints and drawer behavior. Density changes spacing and control height only, not type scale or layout structure.

| Role | Variable | Graphite |
|---|---|---|
| Page | `--bg` | #151719 |
| Navigation, panels, fields | `--panel` | #1D2023 |
| Secondary surfaces | `--raised` | #25292D |
| Dividers and control edges | `--line`, `--edge` | #363C42, #67727B |
| Primary and secondary text | `--ink`, `--sub` | #E3E6E8, #969FA8 |
| Focus, selection and active surface | `--accent`, `--active` | #70B9BD, #223438 |
| Error, success, warning | `--danger`, `--success`, `--warning` | #D77D79, #80B79D, #D2AE76 |

Use system UI sans-serif at 14px, 13px for compact controls, 12px for supporting metadata and 24px for page headings. Use 4, 8, 12, 16 and 24px spacing. Page inset is 16px, grid gap 12px or 8px on small screens. Compact desktop controls are 32px high (Comfortable: 36px; 40px minimum on narrow/coarse pointers) with a 2px radius. Increase targets on touch layouts. Use visible 2px focus rings. Do not rely on colour alone to communicate selection or failure.

## Navigation and contextual workspace

`Shell.svelte` owns the 44px header, explicit Classic Stash link, grouped navigation and main landmark. Keep navigation vertically scrollable independently. Start with the saved desktop default: a 56px collapsed rail or 184px expanded rail, retaining names and tooltips in both modes. The browser-local override `smx.nav.expanded` (`'0'`/`'1'`, malformed treated as unset) takes precedence over the saved default; changing the desktop rail writes only that key and local reset removes only it and `smx.scene.split`. At 700px and below, open a temporary drawer with Escape and focus return. Preserve the existing fragment routes and plugin lifecycle.

## Settings and local overrides

`#settings` sits under **Configuration**, separate from Administration, with the shared Classic Stash exit. Keep the form bounded to about 780px with dividers for Display, Browsing defaults, Tagging defaults and Dashboard layout. Use `Field`, `Confirm`, `Notice` and shared controls. Header status stays beside the primary **Save preferences**, secondary **Cancel changes** and **Reset SMX defaults** actions and announces changes. Stack labels above controls and wrap actions at narrow widths.

Display includes the local override summary and separate **Use saved layout in this browser** explanation/confirmation; local clear affects only `smx.nav.expanded` and `smx.scene.split`, never server preferences or drafts. Browsing defaults list grid/list and bounded sizes per collection with a note that saved values apply on fresh entry and restored history wins. Tagging defaults use stable profile IDs from current rules, guided/free-form mode and player share 35–65. Dashboard layout renders an ordered checkbox plus named Move up/down controls for every section, retaining focus on the moved row; all-hidden Dashboard keeps heading/profile/navigation and links back to Settings. While editing a draft, never apply theme/density/layout globally. Read-only, conflict, stale, retry, unsaved, staged reset and verified-save states remain visibly distinct.

`Toolbar.svelte` groups view search, filter count, sort, continuous or paged navigation, grid or list, size and inspector. Wrap controls without document overflow. Keep applied conditions visible in a separate `.smx-applied` summary with individual removal and clear-all, place paging after the content in `.smx-pager`, and keep collection title/count and page-level actions above the toolbar. Preserve per-view size, list position, search, filters, sort, selection and navigation on return from detail. Inspectors keep their compact artwork, metadata and explicit detail action inside the shared `Workspace` chrome with overlay focus containment, Escape handling and opener restoration.

`Workspace.svelte` has three mutually exclusive states. Start closed. Filters and Inspector replace each other in one 320px panel. Measure available width after left navigation. Dock by default from 1480px of usable width, leaving at least 1160px before gallery insets. Allow manual overlay and return to docking at that width. Below it, overlay without shrinking the grid. On narrow screens constrain the panel to viewport width. Move focus inside on open, wrap keyboard focus in the overlay and restore the trigger on close or Escape.

Store draft conditions, applied conditions, selected IDs and staged edits separately from panel visibility. Applying filters updates the summary. Switching panels, resizing or closing must never commit or discard a draft. Production editors must use the [M3 review and save protocol](synchronization.md). Preserve explicit cancellation, stale-data review and recoverability.

## Media, selection and feedback

Use `MediaGrid.svelte` with the target widths from `src/ui/shared/media.ts` and `Card.svelte` with the appropriate variant. Target widths are starting values. Fill available space with whole columns and allow independent adjustment by view. Fresh collection entries take their grid/list default and size from verified instance preferences (`100–460px`, song `100–300px`); restored history state, explicit user changes and active drafts win, and compact queue rows, inspectors and embedded pickers remain unaffected. Use a single 64px thumbnail row in list mode with the entity-appropriate ratio. Keep square-cornered reserved wells, contain artwork without stretching or cropping, reuse the shared `Cover`/`Picture` fallback paths, show a legible missing-image state, and never turn a reference frame into cropped evidence. Use `smx-inspector-art` size variants for compact inspector imagery and explicit Open details actions rather than full entity editors.

| Variant | Ratio | Target width | Content |
|---|---|---:|---|
| Scene | 16:9 | 310px | Duration on image, title, concise metadata |
| Character and unknown | 2:3 | 250px | Portrait, label, appearances or scene context |
| Tag | 1:1 | 170px | Original SVG, name, usage and category |
| Category | 1:1 | 260px | Art, label, count and short description |
| Song | 1:1 | 180px provisional | Cover, title and recording information |

When a cover is missing or fails to load, use a geometric emblem for a tag, a landscape for a scene and a stylized portrait for a character or appearance. Use the record ID to keep the illustration stable across views, filters, renames and reloads. Include the scene ID for local characters and appearances. Generated portraits are fictional and convey no identity or metadata. Keep all generated covers local to the display. Real artwork takes precedence, and reference image errors stay visible in the reference editor.

On phones allow two small square tiles when they fit. In guided selection use smaller labelled tiles with a check, outline and pressed state. Keep opening distinct from toggling selection. Use `TagChip` for compact assigned summaries and `TagSelector` for small labelled option sets. Key tags by original SVG path and resolve instance mappings explicitly. Preserve duplicate names. Category illustrations in the fixture convey hierarchy only.

Use `Breadcrumbs` for return paths and `Field` for labelled text inputs. Align short fields and labels in compact rows, stacking at narrow widths. `Review` shows before and after values. `Confirm` provides modal keyboard containment, Escape, cancellation and focus return. `Notice` announces status or urgent errors. Provide permission, loading, empty, missing, partial, validation, unsaved, conflict, retry and success states as applicable. Detail pages keep breadcrumbs, entity artwork, name, concise metadata and primary actions in a persistent header above section content where the workflow uses shared tabs; global character detail uses the shared `Tabs` seam for Overview, Scenes, Appearances and clearly marked scaffolded Relationships/Tags locations without adding another tab system or fabricating cross-scene data.

`SearchChoice` uses the approved simplified Bits UI Combobox implementation and behavior in the [SearchChoice contract](search-choice.md): one caller-owned committed selection (or explicit add-only mode), bounded remote results outside the listbox, and a single scoped dismissal/focus boundary with no late focus restoration. Bits UI is an approved preferred foundation only for suitable complex generic components; evaluate further primitives selectively in M12A.6b.1 after M12A.6b CSS foundations, retaining native controls and SMX composites by default.

## Review for every UI milestone

1. Reuse shared components, strict TypeScript, Svelte runes and scoped CSS. Keep platform access outside the pure core. Keep fixture artwork, development selectors and illustrative interactions out of release builds.
2. Check both themes, keyboard-only operation, focus return, accessible names, error recovery and preservation of list and draft state. Test panel changes and resize with unsaved edits.
3. Run Playwright against the guarded Stash plugin at 1920×1080, 1440×900 and a narrow viewport. Verify image decoding, no horizontal overflow, responsive navigation and the Classic Stash exit. Compare actual content density, full rows and columns, text clipping and alignment with the brief.
4. Record evidence, commands and limitations in [progress](progress.md). Use only synthetic media and remove secrets from captures. Review new screen compositions before advancing.

### Inspector navigation

In the M4A scene grid and list, open details directly by default. **Inspect on click** switches card activation to the metadata inspector. Playback stays on the detail page. The development gallery demonstrates inspector-first navigation. Keep selection a separate action. Every populated inspector offers **Open details** for the displayed item, including inspectors opened from the toolbar. Returning restores the originating collection, focus, scroll position, filters and staged notes. Category cards retain direct drill-down. Use selection and the toolbar inspector to inspect a category itself. M3A demonstrates these transitions with local fixtures.
