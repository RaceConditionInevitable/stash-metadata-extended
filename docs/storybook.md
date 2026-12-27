# Storybook fixtures and request mocking

SMX components that read data normally use the same browser `fetch` contract as the plugin: Stash GraphQL at `/graphql`, helper operations through the `Operation` mutation, and media/image routes under `/scene`, `/tag` and `/performer`. Storybook uses one shared request-boundary mock so those components can run without a Stash server while production code keeps its real transports unchanged.

## Architecture

- [`.storybook/mockData.ts`](../.storybook/mockData.ts) builds an in-memory Stash + SMX dataset from the committed fixture sources. It adapts test fixture IDs to the native numeric IDs and `native:<id>` relationship keys expected by the production adapters.
- [`.storybook/mockBackend.ts`](../.storybook/mockBackend.ts) implements the GraphQL queries/mutations, SMX helper operations, image routes and local mutations in memory.
- [`.storybook/preview.ts`](../.storybook/preview.ts) installs the fetch interceptor once and creates a fresh backend for every story render. Theme and density globals are passed into the fixture preferences as well as the production theme wrapper.
- [`.storybook/ThemeDecorator.svelte`](../.storybook/ThemeDecorator.svelte) continues to provide the production `Theme.svelte` wrapper, density tokens and mocked preferences context.
- [`.storybook/storyFixtures.ts`](../.storybook/storyFixtures.ts) remains available for small, prop-focused component fixtures. Data-dependent stories use the shared backend instead of maintaining another dataset.

The mock handles only same-origin Stash endpoints. When a request targets `/graphql` or a supported media/image route it never falls back to the network; an unconfigured backend returns `503`. Other same-origin requests (for example Storybook's own assets) use the original fetch. This makes a missing handler obvious and prevents accidental reads or writes against a real Stash instance.

### Why not MSW?

MSW was evaluated and is not used. The application has a narrow, typed request boundary (`stashTransport` plus the generated GraphQL documents and helper operations) rather than arbitrary REST traffic. A service worker adds registration, static asset and browser-support setup, and can create ordering issues with Storybook/Vite and the browser Vitest runner. A small fetch-boundary backend gives the same request-level fidelity, supports abort signals, simulated latency/errors and in-memory mutations in every Storybook target, and adds no production or runtime dependency.

## Fixture sources

The backend composes existing fixtures rather than maintaining a separate dataset:

- `fixtures/scene-example.json` supplies the canonical scene document, local characters, appearances, relationships, soundtrack usages and review states.
- `fixtures/tag-definitions.json` and `catalog/tag-definitions.seed.json` supply tag names, signatures, categories and catalog mappings. The 177 original catalog entries remain available in the large scenario.
- `catalog/categories.seed.json` supplies the category tree.
- `fixtures/registry-example.json` and the existing Storybook song fixture supply reusable songs and recordings.
- `fixtures/rules-and-profiles.json` supplies the authored profile, question and rule configuration; fixture tag keys are adapted to the instance-scoped native keys used by the production helpers.
- `src/ui/dev/fixtures.ts` supplies deterministic titles and character names for generated scenes, performers and songs.
- `src/core/preferences.ts` and `src/core/questionnaire.ts` supply the default preferences and built-in profile configuration.

The fixture adapter preserves relationships: scene native performer links point at the generated performers, scene documents reference the same performer IDs, tag extensions point at the generated native tags and categories, song usages point at recordings in the shared catalog, and artwork references use the shared placeholder system or the deterministic PNG fixture.

## Story parameters

Every story receives a fresh default backend even when it declares no parameters. A data-dependent story selects a representative state through `parameters.smxMock`:

```ts
import type { Meta, StoryObj } from '@storybook/svelte-vite'

import Browser from './Browser.svelte'

const meta = {
  title: 'Scenes/Browser',
  component: Browser,
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'default' } },
  args: { guided: false },
} satisfies Meta<typeof Browser>

export const Large: StoryObj = {
  parameters: { layout: 'fullscreen', smxMock: { scenario: 'large' } },
}
```

Supported scenarios:

| Scenario | Intended state |
|---|---|
| `default` | Six linked scenes, five performers, fixture categories/tags, songs, rules, queue and saved searches |
| `large` | 105 scenes, 48 performers, all 187 tag definitions, 30 songs and a multi-item queue for pagination and scale |
| `empty` | Empty scene/performer/tag/song collections and saved-search list, with built-in rules for settings and profile screens |
| `missing` | Default data plus a malformed scene document and a scene with a missing performer link |
| `loading` | Deferred responses so loading notices can be reviewed |
| `error` | HTTP `503` for all mocked Stash requests |
| `permission` | HTTP `403` for all mocked Stash requests, including permission-specific notices |

Additional options:

- `delay: number` overrides the response delay in milliseconds.
- `fail: string | string[]` fails matching operations only. Use a GraphQL operation name such as `ScenePage` or a helper label such as `Operation:rules.read`. The default failure status is `503`.
- `theme` and `density` are supplied automatically from the Storybook toolbar globals and are not normally set by stories.

Backends are recreated for each story render, so queue edits, preference saves, catalog edits, tag edits, scene writes and performer updates do not leak between stories. Changes made by a play function persist for that story instance and are discarded on the next render.

## Adding or extending stories

1. Prefer props for components whose state is purely presentational. Add a story variant with `parameters.smxMock` only when the component fetches through adapters or needs a representative data state.
2. Use the shared scenarios first. If a new scenario is genuinely needed, add it in `createMockDataset` in `.storybook/mockData.ts` and reuse the existing fixture JSON/catalog files.
3. If a new adapter request is introduced, add its handler to `MockBackend` in `.storybook/mockBackend.ts` and cover it in `tests/unit/storybook-mock.test.ts`.
4. Use `cover()`/`Cover.svelte` or the imported catalog artwork for imagery. `STORY_PNG_KEY` with the shared PNG data exercises the `artwork.get`/`Picture.svelte` path.
5. Add a `play` function with `storybook/test` (`within`, `userEvent`, `expect`) for interactive states such as search, filters, selection, saving, queue actions and detail navigation.
6. Do not add Storybook conditionals to production components. If a component needs a new API surface, implement it in the adapter and extend the mock boundary instead.

## Mocked contract coverage

The mock serves the generated GraphQL queries used by the UI (`Version`, `ScenePage`, `SearchPage`, `SceneDetail`, `CharacterPage`, `SceneTags`, `ScenePerformers`, `ScenePerformer`, `PerformerLibrary`, `PerformerProfile`, `TaxonomyTags`, `TagAliases`, `Links`, `Sync`, `Snapshot`, `Settings`, `Matches`, `Job`) and the write mutations used by editing flows (`SceneWrite`, `TagWrite`, `TagCreate`, `PerformerWrite`, `PerformerCreate`, `Operation`, `Configure`, `Task`, `Export`, `Import`). Helper operations include taxonomy, song catalog, rules/profiles, queue, preferences, saved search and artwork storage. Media/image routes return stored PNG data or `404`, letting the production placeholder-cover fallback run.

Local mutations are intentionally in-memory: this is sufficient to exercise review screens, verified writes and state refresh in Storybook, but it is not a persistence or backend integration test. Real Stash integration remains covered by the guarded probes and Playwright suites.

## Verification

```sh
npm run check
node_modules/.bin/tsc -p tsconfig.json --noEmit
node_modules/.bin/vitest run tests/unit
PLAYWRIGHT_BROWSERS_PATH="$PWD/.dev/browsers" node_modules/.bin/vitest run --project storybook
npm run build-storybook
npm run build
```

`npm run build` writes the production bundle under `.dev/run/build`; confirm that it contains no Storybook mock assets or decorator strings.

## Current limitations

- Storybook does not play video streams. Scene `stream` paths are `null` in the dataset (or return `404`), so player missing-state notices are shown while metadata browsing and editing remain fully exerciseable.
- The mock models the UI's adapter contract, not every Stash GraphQL field. New production requests need a matching handler.
- In-memory state is isolated per render and does not survive a page reload; persistence across reload/restart is verified by the live probes, not Storybook.
- Very large synthetic datasets are generated deterministically from the shared fixture files rather than checked in as a second dataset. The `large` scenario covers pagination and bounded-read paths without changing the production catalog.
