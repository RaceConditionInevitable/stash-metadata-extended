<script lang="ts">
  import type {Scene} from '../../adapters/stash/probe'
  import TagChip from '../shared/TagChip.svelte'
  import type {Snippet} from 'svelte'
  let {row,performers}:{row:Scene,performers?:Snippet}=$props()
</script>
<p>Scene #{row.id}{row.date?' · '+row.date:''} · {row.files.length} {row.files.length===1?'file':'files'}</p>
<h3>Performers</h3>
{#if performers}
  {@render performers()}
{:else}
  <p>{row.performers.map(p=>p.name).join(', ') || 'None listed'}</p>
{/if}
{#if !performers}
<h3>Native tags</h3>
<div>{#each row.tags as tag}<TagChip label={tag.name}/>{:else}None listed{/each}</div>
<small>These apply to the scene as a whole. They do not identify who did what.</small>
{/if}
<style>
  h3 {font-size:14px;margin:12px 0 4px}
  p,div,small {margin:4px 0 8px;display:flex;flex-wrap:wrap;gap:4px}
  small,p {color:var(--sub)}
</style>
