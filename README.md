# SMX — Stash Metadata Extended

SMX is a [Stash](https://github.com/stashapp/stash) plugin for organizing AMV collections. It adds a visual category browser and tag editor while keeping your scenes, performers and tags in Stash. You can switch back to Classic Stash from any SMX page.

**Development preview · Complete through M12A.6c.** SMX runs against Stash v0.32.1 with synthetic development data. Characters use native performer profiles and a separate scene roster, with reviewed identification, merges and final native tag decisions. See the [roadmap](ROADMAP.md) and [verification history](docs/progress.md) for milestone and platform coverage.

> Use the isolated development instance only. SMX writes native scene, tag and performer metadata, links and images. Installation against a personal or production library has not been validated.

## What you can do today

- **Review library progress.** Open Dashboard, select a profile and follow completeness counts into Tagging queue. Save selected scenes as an ordered queue, resume after restart, and advance or revisit scenes. Stage an Organized flag change for selected scenes, review each change and commit selected items. [Dashboard and queue workflow](docs/ui.md#m12-dashboard-and-tagging-queue).
- **Browse scenes.** Search native metadata, combine tags and performers, and open a result directly in the player. Enable **Inspect on click** to review metadata first. Stash v0.32.1 streams only the primary file. [See the playback limits](docs/dev-environment.md#m4a-scene-browser-and-playback).
- **Search contextual metadata.** In Scenes → Filters → Contextual search, add conditions and choose whether they must match one appearance, one character across variants, one song usage or the whole scene. Combine category descendants, named roles, participant counts, reviewed exclusions and known time ranges with native filters. Apply the filters to see matching scenes and incomplete evidence counts. Use **Save search** to create or update a saved filter and **Load Search** to apply it directly from Scenes. Manage saved searches under **Saved Filters**. [Search semantics](docs/search.md#m9-search-behavior).
- **Manage soundtracks.** Open Songs to create reusable works and distinct recordings, manage artwork and global tags, or export the catalog. Scene Overview shows the soundtrack summary. Attach **Which songs are used in this scene?** to a profile under Administration to enable the guided question. In that question or the Free-form Soundtrack tab, edit usages and intervals, link recordings, and review usage tags before saving. Unidentified Songs groups local usages by scene. Contextual filters support linked songs, recordings, usage timing and explicit soundtrack absence. [Soundtrack workflow](docs/soundtrack.md#m11-workflow).
- **Browse characters.** **Characters** lists the native performer library, including characters without scenes. Open a character to edit its global profile or inspect linked scenes, occurrences, appearances and assignments. Browse scene occurrences and appearances from the collection, or use **Unknown Characters** to identify a local occurrence. [Character ownership and identity](docs/data-model.md#character-identity-and-field-ownership).
- **Author profiles, questions and rules.** Open **Administration** to order reusable questions by profile, choose answer sources through the visual/tree browser, and build library-wide or profile-specific IF–THEN rules. Preview diagnostics against a scene and review before saving. Paused scene drafts migrate explicitly and retain their answers. [Authoring workflow](docs/rules-and-questionnaires.md#m12a4-configuration-workflow).
- **Tag with guidance.** Choose **Guided Tagger**, select Quick, Detailed or an authored profile and open a scene. Switch to Free-form for corrections, pause and resume in the same tab, then review and save once. [Try the guided workflow](docs/dev-environment.md#m8-guided-and-free-form-editing).
- **Edit a scene.** Choose **Edit scene** to update native metadata, adopt one or all native-only performer links into the roster, and add local unknowns, appearances and frame references. Identify an unknown by linking to an existing performer, reviewing a merge, or deliberately creating a performer before reviewing the scene link. When the last eligible contextual tag source is removed, explicitly keep or remove the native scene link in the same review. Keep one editing tab per scene.
- **Edit relationships.** Choose a tag and signature, assign one or more characters to each role and add timing when known. Open the same fact from either perspective. [Try the Relationships tab](docs/dev-environment.md#m6-contextual-assignments).
- **Organize tags visually.** Switch between visual and tree navigation. Create branches for related categories and leaves for tags. A tag can appear in several leaves while keeping one primary home. Counts include each tag only once per subtree.
- **Manage native Stash tags.** Search and filter the flat All Tags collection by category or uncategorized status, create or edit individual tags, and classify uncategorized tags in bulk. Reorganizing categories preserves native genre parents.
- **Choose artwork.** Upload a local image or pick a built-in icon. Saving tag artwork updates Classic Stash too. Category artwork stays in SMX.
- **Map the optional catalog.** Match any of the [177 catalog entries](catalog/) to an existing tag by name or ID. You choose each match explicitly, including entries that share a name.
- **Review changes before saving.** Inspect affected records, cancel edits, and review interrupted operations before resuming them.

## Roadmap

M12A revises the daily workflow in separately reviewed work packages. Songs, dashboard, queue and preferences are complete. M12A.6a adopted the simplified Bits UI Combobox for [SearchChoice](docs/search-choice.md), M12A.6b established the shared visual foundations, and M12A.6b.1 adopted Bits UI Tabs for assignment signatures. [M12A.6c media and layout](docs/implementation/m12a.6/M12A.6c-MEDIA-LAYOUT.md) is complete and accepted. Workflow consolidation, integrated acceptance, incremental re-review and migration remain planned. [Full roadmap and acceptance gates](ROADMAP.md).

## Run locally

For Linux x64, follow the [Linux setup](docs/dev-environment.md#linux-x64) and use `npm` wherever the Windows commands below use `npm.cmd`.

On Windows x64, the tested setup uses PowerShell, [uv](https://docs.astral.sh/uv/), Python 3.12, Node.js 24 with npm, and standalone `ffmpeg.exe` and `ffprobe.exe` on your PATH. Browser tests also require Microsoft Edge.

Use a fresh checkout on a trusted local machine with port `9998` free. Run these commands from the repository root.

```powershell
uv --no-cache sync --locked
uv --no-cache run --locked smx-dev setup
npm.cmd ci --ignore-scripts --no-audit --no-fund --cache .dev/tmp/npm
uv --no-cache run --locked smx-dev deploy
uv --no-cache run --locked smx-dev start
uv --no-cache run --locked smx-dev status
uv --no-cache run --locked smx-dev seed
uv --no-cache run --locked smx-dev seed-tags
```

Setup downloads and verifies the pinned Stash executable. The CLI keeps the development server and its data under `.dev/`. The server listens only on `127.0.0.1:9998` and has no login by default. Other users on the same machine can access it.

### Try it with the sample tags

1. Open [SMX Categories](http://127.0.0.1:9998/plugin/smx/assets/index.html#categories) or choose **SMX** in the [Classic Stash](http://127.0.0.1:9998/) navigation bar.
2. Choose **Add category**, name it **Visuals**, leave its kind as **Branch**, then review and save.
3. Open **Visuals** and add a **Leaf** named **Motion**. The parent is preselected.
4. Go to **All Tags**, open the seeded **SMX Action** tag and choose **Edit tag**. Set **Motion** as its primary category, choose an image, then review and save.
5. Browse **Visuals → Motion** to find the tag. Open **Classic Stash** to see the same tag artwork.

When finished, stop the development instance.

```powershell
uv --no-cache run --locked smx-dev stop
```

## How SMX stores data

SMX uses Stash's GraphQL API for native metadata and extends scene, tag and performer records with versioned custom fields. Native performers are the canonical global characters. The performer extension is optional and does not duplicate native profile data. An on-demand Python helper stores saved searches, rule and profile definitions, song and recording catalog, tagging queue, categories, artwork and pending changes in a separate SQLite file. The plugin requires no Stash fork or additional background server.

Keep the Stash database, blobs and SMX registry together when backing up. On Windows, Stash can temporarily lock a recently saved image. If replacement fails, check the tag and review the pending operation after restarting the development instance. See the [development guide](docs/dev-environment.md) for backup, recovery and local development commands.

## Storybook

Component stories live beside the UI under `src/ui/**/*.stories.ts`. Data-dependent views use a shared request-boundary mock with routes, characters, scenes, tags, songs, profiles and rules built from the existing fixtures, so no Stash server is required. See [Storybook fixtures and request mocking](docs/storybook.md) for scenarios, story parameters and extension guidance.

```sh
npm run storybook          # interactive Storybook on port 6006
npm run build-storybook    # verify the static Storybook build
```

## Development and testing

The development CLI, Python probes and Python unit tests live in [scripts/](scripts/). Run their commands from the repository root as shown below. The UI uses Svelte 5, strict TypeScript and Vite. The [domain logic](src/core/) runs independently of the UI. [Stash adapters](src/adapters/stash/) handle API access.

After the first local deployment, stop the development server and run the checks from the repository root.

```powershell
npm.cmd run check
npm.cmd test
uv --no-cache run --locked python -m unittest -q
uv --no-cache run --locked smx-dev test
uv --no-cache run --locked python -m m4_probe
uv --no-cache run --locked python -m m4a_probe
uv --no-cache run --locked python -m m5_probe
uv --no-cache run --locked python -m m8_probe
uv --no-cache run --locked python -m m9_probe
uv --no-cache run --locked python -m m10_probe
uv --no-cache run --locked python -m m11_probe
uv --no-cache run --locked python -m m12_probe
uv --no-cache run --locked python -m m12a4a_probe
```

The browser suite checks the plugin shell and component gallery. The M4 probe exercises tag and category writes, restart and backup restoration. The M9 probe checks contextual matching, exact pagination and saved searches across a Stash restart. The M10 probe checks scoped rules, category limits, shared tree selection, persisted profiles and draft migration. The M11 probe checks song and recording reuse, usage tagging, optional guided questions, saved usage filters, artwork, catalog transfer and durable restore. The M12 probe checks dashboard completeness, queue restart, per-scene batch review and selective conflict recovery. These probes use temporary instances with synthetic data.

For more detail, see the [architecture](ARCHITECTURE.md), [category model](docs/categories.md), [UI design system](docs/design-system.md), [SearchChoice contract](docs/search-choice.md), [acceptance criteria](docs/acceptance.md), [verification history](docs/progress.md) and [third-party notices](THIRD_PARTY_NOTICES.md).
