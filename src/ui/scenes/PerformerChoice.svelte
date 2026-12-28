<script lang="ts">
  import type { Named } from '../../adapters/stash/probe'
  import { portrait } from '../../adapters/stash/sceneEdit'
  import Cover from '../shared/Cover.svelte'

  let { person }: { person: Named } = $props()
  const source = $derived(portrait(person))
  let failedSource = $state<string>()
</script>

<span class="portrait" aria-hidden="true">
  {#key source}
    {#if source && failedSource !== source}
      {@const url = source}
      <img src={url} alt="" onerror={() => { failedSource = url }}/>
    {:else}
      <Cover kind="character" id={'performer/' + person.id}/>
    {/if}
  {/key}
</span>
<span class="copy">
  <span>{person.name}</span>
  <small>Performer #{person.id}</small>
</span>

<style>
  .portrait { display: grid; place-items: center; width: 24px; height: 36px; flex: none; border: 1px solid var(--line); background: var(--raised); overflow: hidden; }
  .portrait :global(img) { display: block; width: 100%; height: 100%; object-fit: contain; }
  .copy { display: grid; min-width: 0; flex: 1; }
  small { color: var(--sub); }
</style>
