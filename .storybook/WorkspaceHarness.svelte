<script lang="ts">
  import { onMount, tick } from 'svelte'
  import Workspace from '../src/ui/shared/Workspace.svelte'
  import Field from '../src/ui/shared/Field.svelte'
  import Notice from '../src/ui/shared/Notice.svelte'
  import Cover from '../src/ui/shared/Cover.svelte'

  let {
    visible = true,
    expanded = false,
    initialPanel = '' as '' | 'Filters' | 'Inspector',
    inspectorTitle = 'Inspector',
  }: {
    visible?: boolean
    expanded?: boolean
    initialPanel?: '' | 'Filters' | 'Inspector'
    inspectorTitle?: string
  } = $props()

  let workspace: Workspace
  let query = $state('')
  let note = $state('Retain this draft when switching panels.')

  onMount(() => {
    if (initialPanel) void tick().then(() => workspace.show(initialPanel))
  })
</script>

<Workspace bind:this={workspace} {visible} {expanded} {inspectorTitle}>
  {#snippet filters()}
    <Field label="Search collection" bind:value={query} hint="Draft criteria stay here until applied." />
    <label class="smx-field"><span class="smx-label">Draft note</span>
      <textarea rows="3" bind:value={note}></textarea>
    </label>
    <div class="smx-actions">
      <button type="button" data-primary>Apply filters</button>
      <button type="button">Clear draft</button>
    </div>
  {/snippet}
  {#snippet inspector()}
    <div class="smx-inspector-art smx-inspector-art--square smx-media-well smx-media-well--square">
      <Cover kind="tag" id="inspector/selected-record" />
    </div>
    <h3 class="smx-section-title">Selected record</h3>
    <p class="smx-meta">Clothing / Accessories · ID 1</p>
    <p class="smx-meta">A compact overview with retained draft state and an explicit route to the dedicated detail page.</p>
    <label class="smx-field"><span class="smx-label">Draft note</span>
      <textarea rows="3" bind:value={note}></textarea>
    </label>
    <a class="smx-action-link" href="#example-detail">Custom tabbable link</a>
    <div class="smx-actions">
      <button type="button" data-primary>Open details</button>
    </div>
  {/snippet}
  <section class="smx-page">
    <header class="smx-page-head">
      <div class="smx-title-block">
        <div class="smx-title-row">
          <h1 class="smx-page-title">Collection</h1>
          <span class="smx-meta smx-numeric">6 results</span>
        </div>
      </div>
      <div class="smx-actions">
        <button type="button" onclick={() => void workspace.show('Filters')}>Open filters</button>
        <button type="button" onclick={() => void workspace.show('Inspector')}>Open inspector</button>
      </div>
    </header>
    <Notice kind="empty" message="Collection content sits behind the docked or overlay workspace." />
  </section>
</Workspace>
