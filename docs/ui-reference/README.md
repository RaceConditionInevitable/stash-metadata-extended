# SMX visual references

Extract the enclosing ZIP into the existing SMX repository root. This adds `docs/ui-reference/` and `CODEX-M3A-REVISION.md` only; no source files or existing roadmap are replaced. Commit or retain separately as desired. These references reconstruct the design discussed in ChatGPT; they are not literal exports of the earlier interactive chat components.

Read `DESIGN-BRIEF.md` first. The mockups are static PNG compositions (not screenshots of the actual plugin or the HTML prototype). Titles, counts, scenes and portraits are fictional. All tag images are the original 177 SVGs copied solely to make the reference portable. The prototype uses no network, API, production Stash or additional dependencies. Open `index.html` in a browser; if local-file loading is restricted, use `python -m http.server 8765 --bind 127.0.0.1 --directory docs/ui-reference` from repo root and open http://127.0.0.1:8765. The prototype is optional; JavaScript syntax was checked, but browser execution in the authoring environment was blocked by browser policy, so interactions are unverified. It is not a functional app and does not implement all mock controls. Use the PNGs and brief as the visual authority, then verify the real Svelte implementation. Do not copy fixture artwork into production.

## Reference index

| File (in `screenshots/`) | Focus |
|---|---|
| 01-scenes-1920.png | Full-width media grid, compact navigation and toolbar |
| 02-characters-1920.png | Large 2:3 portrait cards, minimal framing |
| 03-tags-1920.png | Square original SVGs, compact labels |
| 04-tags-filters-docked-1920.png | Expanded nav + docked contextual filters |
| 05-tags-inspector-1920.png | Same workspace in inspector mode; active filter retained |
| 06-category-browser-1920.png | Nested category browsing, descriptions and icons |
| 07-scene-detail-1920.png | Player and character/relationship/soundtrack extension points |
| 08-guided-tagger-1920.png | Compact visual selection grids and steps |
| 09-scenes-1440.png | Smaller desktop density |
| 10-scenes-filters-overlay-1440.png | Temporary overlay when docking would compress gallery |
| 11-metadata-editor-1440.png | Compact technical form and conflict feedback |

All mockups are illustrative and no exact pixel matching is required. Icons shown for organizational categories are reuse examples, not additional native tags or new taxonomy assignments. Semantic color tokens and target sizes are in `tokens/graphite.json`.
