<script lang="ts">
  import {sceneReader,type Filters} from '../../adapters/stash/scenes'
  import type {Named} from '../../adapters/stash/probe'
  import Card from '../shared/Card.svelte'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import Cover from '../shared/Cover.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Notice from '../shared/Notice.svelte'
  let {kind,selected=$bindable([]),pick,present=[]}:{kind:keyof Filters,selected?:Named[],pick?:(item:Named)=>void,present?:readonly string[]}=$props()
  const label=$derived(kind==='tags'?'Native tags':'Performers')
  let search=$state(''), page=$state(1), retry=$state(0)
  let result=$state<{count:number,rows:Named[]}>(), failed=$state(false)
  $effect(()=>{
    const controller=new AbortController()
    const q=search, n=page, k=kind
    retry
    result=undefined
    failed=false
    const timer=setTimeout(async()=>{
      try {
        const data=await sceneReader(controller.signal).choices(k,q,n)
        if(!controller.signal.aborted) result=data
      } catch { if(!controller.signal.aborted) failed=true }
    },180)
    return ()=>{clearTimeout(timer); controller.abort()}
  })
</script>
<section>
  <h3>{label}</h3>
  <input type="search" aria-label={'Search '+label} placeholder={'Search '+label.toLowerCase()} bind:value={search} oninput={()=>page=1}/>
  {#if failed}
    <Notice kind="error" message="Cannot load choices." retry={()=>retry++}/>
  {:else if result}
    <div class:cards={kind==='performers'&&!!pick} class="results">
    {#each result.rows as item (item.id)}
      {@const pressed=selected.some(x=>x.id===item.id)}
      {#if pick}
        {#if kind==='performers'}<Card variant="character" title={item.name} meta={'Performer #'+item.id}
          badge={present.includes(item.id)?'Already in this scene':undefined} image={portrait(item)} open={()=>pick(item)}>{#snippet art()}<Cover kind="character" id={'performer/'+item.id}/>{/snippet}</Card>
        {:else}<button onclick={()=>pick(item)}>{item.name} · #{item.id}</button>{/if}
      {:else}
      <TagChip label={item.name} {pressed} toggle={()=>selected=pressed?selected.filter(x=>x.id!==item.id):[...selected,item]}/>
      {/if}
    {:else}<span>No matches</span>{/each}
    </div>
    {#if page>1 || result.count>12}
      <div>
        <button disabled={page===1} onclick={()=>page--}>Previous {kind}</button>
        <button disabled={page*12>=result.count} onclick={()=>page++}>Next {kind}</button>
      </div>
    {/if}
  {:else}<span role="status">Loading…</span>{/if}
</section>
<style>
  section {display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
  .results {display:flex;flex-wrap:wrap;gap:8px}
  .cards {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,120px),1fr))}

  h3,input,div {width:100%;margin:0}
</style>
