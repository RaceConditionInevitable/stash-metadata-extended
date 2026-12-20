# SMX visual direction — M3A revision

This brief records the agreed design direction, not a new domain architecture. The PNGs are recreated static layout mockups using original tag SVGs and fictional vector artwork; they are not screenshots of an implemented SMX plugin. The optional HTML reference is not production code. Do not copy its mock state or treat its controls as implemented requirements. Use it for composition, spacing and visual direction. Resolve layout details through the real Svelte component gallery and browser tests.

## Design intent
Form follows function. Create a technical, compact, restrained desktop-style interface whose primary content is imagery, not interface chrome. Avoid marketing headings, large rounded cards, oversized padding, nested cards, gratuitous shadows, gradients, decorative accent colors and pill-shaped controls. Flat image + label compositions are the default for browsing; concise technical forms are the default for editing. Preserve the existing metadata safety/validation/conflict-review components.

## Semantic design tokens
Graphite dark is the initial default. Use centralized semantic CSS variables (not per-component hardcoded colors); retain the existing light theme if present and preserve the ability to add user-configurable themes later. No theme editor in M3A. See `tokens/graphite.json`. Use 0–3px radius on ordinary controls, 0px on artwork; focus and selection outlines are allowed. Use 4px spacing scale (4, 8, 12, 16, 24), 8–12px gallery gutters, 16–24px page margins, 13–14px text, 12px secondary text where readable, 22–26px page headings, 28–34px standard desktop controls. Do not compromise contrast, focus visibility, keyboard access or touch targets to achieve density. Use neutral sans-serif (system UI, locally bundled Inter optional), no remote runtime font requests.

## Layout
- Fluid, full-width workspace. No arbitrary max-width on galleries; maximum widths are appropriate for long prose/forms. Avoid blank margins and unnecessary containers.
- Global left navigation: independently scrollable, grouped, 56px icon rail / approximately 184px expanded, user-controlled and remembered, accessible names and tooltips in compact mode, active indication via thin accent and subtle surface. Classic Stash link always accessible. Closed right workspace and collapsed navigation are the initial browsing defaults. Navigation can be expanded explicitly; no hover-only functions.
- One contextual right workspace (approximately 320px default; adjustable if sensible). Its modes are closed, filters or inspector; never two distinct sidebars at once. Filters and selection state are independent of whether the panel is open. Switching to inspector must preserve active filters and draft filter values; returning to filters must restore them. Active filters remain visible in compact removable toolbar summaries, with a clear-all action. Do not silently drop unsaved edits; retain existing staged-change protections.
- Dock on wide layouts when sufficient usable gallery width remains; overlay when docking would substantially compress content. Determine this from usable workspace width, not just device name. At narrow widths, left nav becomes a drawer and right workspace a temporary panel. Use intentional transitions; no unexpected reflow during normal use. Provide close/overlay/dock controls where appropriate, keyboard access, focus restoration, Escape handling, and avoid horizontal page scrolling. An overlay may obscure gallery content temporarily; the user must be able to close it. Panel state should not change filter semantics.
- Compact view-specific toolbar: search, basic filter shortcuts as appropriate, advanced filter toggle with count, sort, grid/list, size, pagination/continuous mode. Advanced context rules belong in the shared panel; no full query editor implementation in M3A. Keep active conditions visible and avoid duplicated controls. Do not make a global top navigation alternative in this iteration.

## Media presentation
Each entity has a dedicated presentation appropriate to its geometry. All widths are initial target values in CSS px, not hard constraints or fixed column counts; use responsive grids and independently adjustable size settings (remember per view when implementing the real view). Avoid unnecessary stretching or cropping. Respect existing images, never modify the original tag art.

| Entity | Image ratio | Default target width |
|---|---|---:|
| Scene | 16:9 | 310 |
| Character / unknown character | 2:3 | 250 |
| Tag | 1:1 | 170 |
| Category | 1:1 | 260 |
| Song | 1:1 | 180 (proposed starting point) |

- Browse: image edge-to-edge without padded wrapper or visible card border by default, title + one concise metadata line. Category cards also show a short description. Use consistent image areas; scene duration overlay is appropriate. Provide readable fallback for missing media without making all portraits tiny avatars. Preserve the square, sharp-cornered, solid-background SVG artwork. Respect crop/fit choices; never stretch art.
- Selection: compact visual grids, obvious selection outline/check, keyboard interaction, labels always present. Selection and navigation are distinct actions where both are needed.
- Summary: compact tag chip with small SVG and text for already assigned tags. This does not replace large browsing/selection cards.
- List variant: thumbnail + concise metadata; no need to make every view a grid.
- Use real fixture collections (at least 30 scenes, several character rows, original tag SVGs, nested category examples) to evaluate density at 1920×1080 and 1440×900. At 1920×1080 with rail collapsed/panel closed, aim for roughly 5 scenes, 6 portraits, 10 tags, 6 category tiles per row at the target sizes. These are estimates, not rigid breakpoints. Preserve density and usability when panels are open. Prefer user-adjustable sizes over excessive stretching.

## Scope and implementation
M3A is the reusable visual foundation and composition previews only. No live CRUD/browsing implementation, contextual query engine, real playback, rules editor, questionnaire persistence or song registry functionality belongs here. Keep fixture previews clearly labelled. Preserve M0A–M3 and their tests, storage, typed API adapters, domain logic and synchronization. Implement with existing Svelte 5 / TypeScript / Vite and CSS structure; don't introduce a new UI framework or duplicate metadata logic. Use the actual repository catalog icons rather than adding a second production catalog. Do not add a production server or access production Stash.

Later milestones should follow this brief via `docs/design-system.md` in the real repo. Existing accepted `AGENTS.md` constraints remain binding. If a mockup contradicts a written decision, follow the brief and discuss substantive deviations rather than silently copying the image.
