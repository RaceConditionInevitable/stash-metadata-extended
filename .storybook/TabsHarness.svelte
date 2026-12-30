<script lang="ts">
  import { untrack, type Snippet } from 'svelte'
  import Tabs from '../src/ui/shared/Tabs.svelte'

  type Item = { value: string; label: string; disabled?: boolean }
  const defaults: Item[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'details', label: 'Details' },
    { value: 'history', label: 'History' },
  ]
  let {
    label = 'Example sections',
    items = defaults,
    initialValue = '',
    actions,
    duplicate = false,
    value: _value,
    onChange: _onChange,
    panel: _panel,
    showPanelAction = true,
  }: {
    label?: string
    items?: readonly Item[]
    initialValue?: string
    actions?: Snippet
    duplicate?: boolean
    value?: string
    onChange?: (value: string) => void
    panel?: Snippet<[string]>
    showPanelAction?: boolean
  } = $props()

  const first = untrack(() => initialValue || items.find(item => !item.disabled)?.value || '')
  let current = $state(first)
  let second = $state(first)

</script>

{#snippet defaultPanel(value:string)}
    <section class="smx-panel">
      <h3 class="smx-subheading">Panel {value}</h3>
      {#if showPanelAction}<button type="button">Action in panel {value}</button>{/if}
    </section>
  {/snippet}

<div class="tabs-harness">
  <Tabs {label} {items} value={current} onChange={next => current = next} panel={defaultPanel} {actions}/>
  {#if duplicate}
    <Tabs label={label + ' copy'} {items} value={second} onChange={next => second = next} panel={defaultPanel}/>
  {/if}
</div>

<style>
  .tabs-harness {display:grid;gap:var(--space-4);min-width:0}
</style>
