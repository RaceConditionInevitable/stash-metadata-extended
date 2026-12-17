<script lang="ts">
  import { untrack } from 'svelte'
  import type {Category,Edit} from '../../core/taxonomy'
  import Links from './Links.svelte'
  import Artwork from './Artwork.svelte'
  import Field from '../shared/Field.svelte'
  let {categories,review}:{categories:Category[],review:(edit:Edit)=>void}=$props()
  function blank():Category {
    return {id:crypto.randomUUID(),label:'',description:'',artwork:null,kind:'branch',order:0,primary:null,secondary:[]}
  }
  let draft=$state(blank())
  let relocate=$state<string|null>(null)
  let original=$derived(categories.find(c=>c.id===draft.id))
  const options=$derived(categories.filter(c=>c.id!==draft.id))
  function choose(id='') {
    draft=structuredClone(untrack(()=>categories.find(c=>c.id===id))??blank())
    relocate=null
  }
  function preview(remove=false) {
    review({type:'category',value:$state.snapshot(draft),remove,relocate})
  }
</script>

<form onsubmit={event=>{event.preventDefault();preview()}}>
  <label>Category to edit
    <select value={original?.id??''} onchange={event=>choose(event.currentTarget.value)}>
      <option value="">New category</option>
      {#each categories as c (c.id)}<option value={c.id}>{c.label} · {c.id.slice(0,8)}</option>{/each}
    </select>
  </label>
  <div><Field label="Category label" bind:value={draft.label} required/></div>
  <label>Description<textarea rows="3" bind:value={draft.description}></textarea></label>
  <Artwork bind:value={draft.artwork}/>
  <div class="bar">
    <label>Kind<select bind:value={draft.kind}>
      <option value="branch">Branch · categories</option><option value="leaf">Leaf · tags</option>
    </select></label>
    <label>Sort order<input type="number" required bind:value={draft.order}/></label>
  </div>
  <Links categories={options} parent bind:primary={draft.primary} bind:secondary={draft.secondary}/>
  {#if original}
    <label>Relocate existing links on conversion or deletion
      <select bind:value={relocate}>
        <option value={null}>No linked records</option>
        {#each options.filter(c=>c.kind===original?.kind) as c}
          <option value={c.id}>{c.label} · {c.id.slice(0,8)}</option>
        {/each}
      </select>
    </label>
  {/if}
  <div class="bar">
    <button type="button" onclick={()=>choose(original?.id)}>Discard</button>
    {#if original}<button type="button" onclick={()=>preview(true)}>Review deletion</button>{/if}
    <button data-primary>Review changes</button>
  </div>
</form>
<style>
  form,label { display:grid; gap:4px; min-width:0 }
  form { max-width:760px; gap:12px }
  .bar { display:flex; flex-wrap:wrap; align-items:end; gap:12px }
</style>
