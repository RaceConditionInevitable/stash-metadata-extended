<script lang="ts">
  import { untrack } from 'svelte'
  import SearchChoice from '../src/ui/shared/SearchChoice.svelte'
  import PerformerChoice from '../src/ui/scenes/PerformerChoice.svelte'

  type Choice = {
    id: string
    name: string
    image_path?: string | null
    gender?: string | null
    disabled?: boolean
    meta?: string
  }

  type Load = (query: string, page: number, signal: AbortSignal) => Promise<{ rows: readonly Choice[]; count: number }>

  let {
    label = 'Song',
    options = [],
    initialSelectedId = null,
    initialSelected = '',
    afterClearId = null,
    afterClearLabel = '',
    load,
    disabled = false,
    rich = false,
    clearable = true,
    showExit = false,
  }: {
    label?: string
    options?: readonly Choice[]
    initialSelectedId?: string | null
    initialSelected?: string
    afterClearId?: string | null
    afterClearLabel?: string
    load?: Load
    disabled?: boolean
    rich?: boolean
    clearable?: boolean
    showExit?: boolean
    choose?: (choice: Choice) => void
  } = $props()

  let selection = $state(untrack(() => initialSelectedId === null ? null : { id: initialSelectedId, name: initialSelected }))
  const selectedId = $derived(selection?.id ?? null)
  const selectedLabel = $derived(selection?.name ?? '')
  let chosen = $state<Choice>()
  let clearCount = $state(0)

  function choose(choice: Choice) {
    selection = choice
    chosen = choice
  }

  function clear() {
    clearCount += 1
    chosen = undefined
    selection = afterClearId === null ? null : { id: afterClearId, name: afterClearLabel }
  }
</script>

<SearchChoice
  {label}
  {options}
  {selection}
  choose={choose}
  onClear={clearable ? clear : undefined}
  {load}
  {disabled}
  option={rich ? performer : undefined}
/>
{#snippet performer(person: Choice)}<PerformerChoice {person}/>{/snippet}
{#if showExit}<button type="button">After picker</button>{/if}
<dl class="result">
  <div><dt>Selected ID</dt><dd data-testid="selected-id">{selectedId === null ? 'none' : JSON.stringify(selectedId)}</dd></div>
  <div><dt>Selected display</dt><dd data-testid="selected-label">{selectedLabel || 'none'}</dd></div>
  <div><dt>Last chosen</dt><dd data-testid="last-chosen">{chosen ? JSON.stringify({ id: chosen.id, name: chosen.name, image_path: chosen.image_path ?? null }) : 'none'}</dd></div>
  <div><dt>Clear count</dt><dd data-testid="clear-count">{clearCount}</dd></div>
</dl>

<style>
  .result { display: grid; gap: 4px; margin: 12px 0 0; font-size: 12px; min-width: 260px; }
  .result div { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 8px; }
  dt { color: var(--sub); }
  dd { margin: 0; overflow-wrap: anywhere; }
</style>
