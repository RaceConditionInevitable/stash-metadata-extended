<script lang="ts">
  import type {Scene} from '../../adapters/stash/probe'
  import TagChip from '../shared/TagChip.svelte'
  let {row,sceneOnly=false}:{row:Scene,sceneOnly?:boolean}=$props()
</script>
<p class="smx-meta">Scene #{row.id}{row.date?' · '+row.date:''} · {row.files.length} {row.files.length===1?'file':'files'}</p>
{#if !sceneOnly}
<h3 class="smx-subheading">Performers</h3>
<p class="smx-meta">{row.performers.map(p=>p.name).join(', ') || 'None listed'}</p>
<h3 class="smx-subheading">Native tags</h3>
<div class="tags">{#each row.tags as tag}<TagChip label={tag.name}/>{:else}<span class="smx-meta">None listed</span>{/each}</div>
<small class="smx-hint">These apply to the scene as a whole. They do not identify who did what.</small>
{/if}
<style>
  p,small,div {margin:var(--space-1) 0 var(--space-2)}
  h3 {margin:var(--space-3) 0 var(--space-1)}
  .tags {display:flex;flex-wrap:wrap;gap:var(--space-1)}
</style>
