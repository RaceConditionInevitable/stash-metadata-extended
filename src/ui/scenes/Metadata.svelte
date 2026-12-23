<script lang="ts">
  import type {Scene} from '../../adapters/stash/probe'
  import TagChip from '../shared/TagChip.svelte'
  let {row,sceneOnly=false}:{row:Scene,sceneOnly?:boolean}=$props()
</script>
<p>Scene #{row.id}{row.date?' · '+row.date:''} · {row.files.length} {row.files.length===1?'file':'files'}</p>
{#if !sceneOnly}
<h3>Performers</h3>
<p>{row.performers.map(p=>p.name).join(', ') || 'None listed'}</p>
<h3>Native tags</h3>
<div>{#each row.tags as tag}<TagChip label={tag.name}/>{:else}None listed{/each}</div>
<small>These apply to the scene as a whole. They do not identify who did what.</small>
{/if}
<style>
  h3 {font-size:14px;margin:12px 0 4px}
  p,div,small {margin:4px 0 8px;display:flex;flex-wrap:wrap;gap:4px}
  small,p {color:var(--sub)}
</style>
