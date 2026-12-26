# Visual references and browser evidence

The approved reference is **SMX M12A Prototype v3**: `.dev/smx-m12a-codex-handover/smx-m12a-prototype.html`, `SMX-M12A-DESIGN-SPEC.md` §3, §6, §7 and §9, and `CODEX-M12A-HANDOVER.md` §3/§5. Treat the hierarchy, actions, selected state and order of interaction as requirements, with the explicit live-data differences below. Do not copy the prototype’s JS, CSS, fixture artwork, demo values or dialogs into the release.

## Reproduce the evidence

From the repository root with installed npm/uv tools. Linux here used the existing local Node/Chromium; use the [project setup](../../dev-environment.md) for your environment. Keep the approved source archive unchanged. Browser requests outside the fixed loopback origin are blocked for evidence; the prototype itself opens with `file://`.

```bash
export PATH="$PWD/.dev/node/bin:$PATH"                      # if using repo-local Node
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers"        # if using repo-local Chromium
node .dev/smx-m12a-codex-handover/capture-reference.cjs .dev/run/m12a5-planning/supplied
node docs/implementation/m12a.5/evidence/capture.mjs reference

# Historical baseline is the checked release at 28bc8e6; use the corresponding deployed
# plugin for a baseline rerun. Keep the normal development instance stopped.
uv --no-cache run --locked smx-dev status
uv --no-cache run --locked python -u docs/implementation/m12a.5/evidence/capture_baseline.py
```

For Edge where required, set `SMX_REFERENCE_CHANNEL=msedge`. The tracked capture scripts are planning tools, not shipped code. The baseline runner copies the checked deployed plugin into a marked temporary sandbox, verifies v0.32.1/schema and matching lab DB, seeds synthetic scenes, then creates one work **Planning work**, versions **Original** (140 BPM) and **Alternate** (112 BPM), one linked usage per version in **Sample solo**/**Sample variants**, one local unknown usage in **Sample unknown**, and a two-scene Quick queue. It interacts with the actual UI, cancels draft changes, and cleans up the owned lab. It never writes to the usual dev library. Use existing product probes rather than this historical baseline script as the basis for acceptance of changed selectors.

Files: `.dev/run/m12a5-planning/{supplied,reference,actual}/` with `manifest.json` in each, PNG extensions. Suffixes `-1920`, `-1440`, `-375` indicate 1920×1080, 1440×900, 375×812; supplied capture covers desktop only. Reproduction instructions and scripts are tracked; PNGs under `.dev` are local evidence. Planning run: **38 supplied desktop captures** passed their image/layout checks, **45 interactive reference captures**, **39 deployed captures**, no page errors on the completed interactive runs. Four prototype narrow workspace states overflowed (scene picker/open and queue/dashboard resume; widths 467–477px at 375px); the deployed baseline at the measured states did not. Follow the production responsive Graphite layout, not prototype overflow. The audited captures are a visual/source comparison, not approval of any unimplemented feature.

## Songs and recordings

| State and exact prototype actions | Reference stem | Actual comparator / implementation direction |
|---|---|---|
| Songs from left nav. Inspect square art and one title/artist/recording count per work. Press **List**, type `Night` into Search songs or artists, Tab to apply mock search. | `songs-grid`, `songs-list-filtered` | `songs`, `songs-return`: actual already has one work per card with acreage for art. Preserve. Add shared toolbar, alphabetical direction, archived filter and Inspector. Real search responds to typed input; no mock totals. |
| From filtered list open first row **Midnight Drift**; Original is selected. Click **Slowed** card. Compare BPM, recording summary and linked scenes; click **Songs** breadcrumb and verify search/list retained. | `song-original`, `song-slowed`, `songs-return` | `song-detail`, `song-recording` show text links, not recording cards. Keep work artwork/header fixed; then recording cards, selected recording metadata and 16:9 linked scene cards. Real versions have their own fields, may lack artwork/key/BPM, and only exact persisted recording references qualify. Link into existing Soundtrack. Real-only Edit song/Edit recording/Add recording and archive/import/export retain reviewed actions, not permanent forms. |
| **Tagging → Soundtrack** (eighth step; `setQ(7)` in reference capture) → **Select recording** → **Night Signal** → Select on **Slowed** row. | `scene-recording-picker`, `scene-recording-picked` | Same stems under `actual`: `Sample unknown → Edit scene → Soundtrack → Identify usage → Planning work → Alternate`. Production already uses the approved shared workspace and visual recording cards; preserve that inline search flow instead of replacing it with the older mock modal/text rows. Catalog card selection changes a view; selecting in the scene edits the existing draft only. |

Use the [5a layout](M12A.5a-SONGS.md#layout-and-interactions) for primary/secondary action placement and new inspector states absent from the prototype. Fallback illustration is a display state, never fixture persisted as real art.

## Dashboard

| State and exact prototype actions | Reference stem | Actual comparator / implementation direction |
|---|---|---|
| Open Dashboard and choose **Quick** in the top profile dropdown. Start at **Continue tagging** left (thumbnail, profile, position, progress, Resume), **Library review** and **Review by context** below it; **Identification tasks** and **Scenes needing review** on right. | `dashboard-quick` (supplied `dashboard` for default) | `dashboard`, `dashboard-detailed`: real picker changes evaluated counts; baseline has stats-first full-width rows and no identification block. Copy hierarchy, render live values and distinctions; keep actionable pending/complete/N/A/unavailable links. |
| Review and metric buttons lead to Queue in the mock; identification Open goes to general Characters/Songs. Click **Resume** to enter Tagging. | `dashboard-resumed` | `queue-resumed`: actual uses shared scene workspace with persistent position. Route identification links to exact Unknown galleries and metric/context links to actual filters. Prototype profile select does not recompute numbers; relationships/soundtrack example rows are not new metric definitions. No separate resume editor. |

See [5b layout](M12A.5b-DASHBOARD-QUEUE.md#dashboard-exact-layout-and-behavior). Default visual order follows the reference; reordered/hidden sections use the same component hierarchy with persisted settings.

## Queue

| State and exact prototype actions | Reference stem | Actual comparator / implementation direction |
|---|---|---|
| Open **Queue**. Compare compact **Available work** rows with **Active queue** (ordinal, highlighted current, progress and Open). | `queue-start` | `queue-available`, `queue-saved`: baseline only shows one list at a time; it already has real progress, posters, pending context breakdown and staged Organized. Keep them within two visible regions; batch remains contextual. |
| Press first available **+ Queue** and observe Active queue length; press enabled **↓** on first active item; then **Open** a row and inspect entered workspace. | `queue-added-reordered`, `queue-opened` | `queue-resumed`, `queue-skipped`: actual opens shared player/roster/questionnaire; Skip updates the visible position, Previous revisits. Preserve verified cursor; mock immediate append/reorder becomes reviewed persistence. Prototype dropdown/status percentages are static; active progress uses the real queue profile, and skipped items are not automatically reviewed. |

Use the [5b Queue behavior](M12A.5b-DASHBOARD-QUEUE.md#queue-exact-layout-and-behavior) for load/review/conflict/retry and finished queue captures missing from the simulation. Narrow: keep available/active distinct and keyboard-reachable, avoid tiny side-by-side rows.

## Settings

| State and exact prototype actions | Reference stem | Actual comparator / implementation direction |
|---|---|---|
| Open **Settings** from Configuration. Header action above bounded Display, Browsing, Tagging defaults, Dashboard layout groups. | `settings` | `settings-falls-back`: actual has no Settings nav and a direct fragment resolves to Dashboard. `Shell`/`Theme`/`TaggingSplit` are the footing, not a settings implementation. |
| Choose **Light** in first combobox, move first section down, uncheck first visible section; inspect reordered form. Click **Save preferences** and observe the simulation-only dialog. | `settings-light-reorder`, `settings-save-demo` | Reference choice does not recolor the shell or persist; checkboxes are illustrative. Production applies verified server defaults on Save, preserves real Light and Graphite tokens, adds real Cancel/Reset and local override distinction. Add `Scenes needing review` toggle as the fifth existing dashboard capability; prototype lists four rows. |

See [5c layout](M12A.5c-SETTINGS.md#current-state-and-intended-layout). At implementation gates capture visible keyboard focus, draft and verified states, actual Light, and before/after dashboard ordering. Do not match the mock's unsupported prototype actions.
