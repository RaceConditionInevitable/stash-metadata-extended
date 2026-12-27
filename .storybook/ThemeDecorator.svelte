<script lang="ts">
  import { setContext, tick } from 'svelte'
  import type { Snippet } from 'svelte'

  import Theme from '../src/ui/shared/Theme.svelte'
  import { clonePreferences, defaultPreferences } from '../src/core/preferences'
  import { preferencesContext, type PreferencesStore } from '../src/ui/preferences'

  let {
    mode = 'dark',
    density = 'compact',
    children,
  }: {
    mode?: 'dark' | 'light'
    density?: 'compact' | 'comfortable'
    children: Snippet
  } = $props()

  let frame: HTMLDivElement

  const preferences = $state<PreferencesStore>({
    preferences: clonePreferences(defaultPreferences),
    verified: true,
    hasVerified: true,
    loading: false,
    settled: true,
    error: '',
    navOverride: undefined,
    splitOverride: undefined,
    storageAvailable: true,
    retry: async () => {},
    applyVerified: saved => {
      preferences.preferences = clonePreferences(saved)
    },
    setNavOverride: value => {
      preferences.navOverride = value
    },
    setSplitOverride: value => {
      preferences.splitOverride = value
    },
    clearLocalOverrides: () => {
      preferences.navOverride = undefined
      preferences.splitOverride = undefined
    },
  })
  setContext(preferencesContext, preferences)

  $effect(() => {
    preferences.preferences.values.display.theme = mode
    preferences.preferences.values.display.density = density
    const nextMode = mode
    const nextDensity = density
    void tick().then(() => {
      const theme = frame?.querySelector<HTMLElement>('.theme')
      if (!theme || nextMode !== mode || nextDensity !== density) return
      const style = getComputedStyle(theme)
      const root = document.documentElement
      root.style.colorScheme = nextMode
      root.style.backgroundColor = style.backgroundColor
      document.body.style.backgroundColor = style.backgroundColor
      document.body.style.color = style.color
    })
  })
</script>

<div class="storybook-theme" bind:this={frame}>
  <Theme {mode} {density}>{@render children()}</Theme>
</div>

<style>
  :global(html),
  :global(body) {
    margin: 0;
  }
  .storybook-theme {
    display: contents;
  }
</style>
