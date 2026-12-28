<script lang="ts">
  import {sceneReader,type Filters} from '../../adapters/stash/scenes'
  import type {Named} from '../../adapters/stash/probe'
  import {taxonomyRepository,stashTransport} from '../../adapters/stash/taxonomy'
  import {paths} from '../taxonomy/catalog'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import SearchChoice from '../shared/SearchChoice.svelte'
  import PerformerChoice from './PerformerChoice.svelte'
  import ReferenceTree from '../shared/ReferenceTree.svelte'
  import Card from '../shared/Card.svelte'
  import Cover from '../shared/Cover.svelte'
  import Notice from '../shared/Notice.svelte'
  let {kind,selected=$bindable()}:{kind:keyof Filters,selected:Named[]}=$props()
  let library=$state.raw<Awaited<ReturnType<ReturnType<typeof taxonomyRepository>['read']>>>(),failed=$state(false)
  let portraits=$state<Record<string,Named>>({})
  const definitions=$derived(library?.tags.map(t=>({key:t.id,displayName:t.name,primaryCategoryId:t.extension?.primary??'uncategorized',secondaryCategoryIds:t.extension?.secondary??[]}))??[])
  const artwork=$derived(library?.tags.map(t=>({key:t.id,artwork:t.extension?.artwork??null}))??[])
  const load=(q:string,page:number,signal:AbortSignal)=>sceneReader(signal).choices(kind,q,page)
  $effect(()=>{
    if(kind!=='tags')return
    const controller=new AbortController()
    taxonomyRepository(stashTransport(controller.signal),paths).read().then(data=>{if(!controller.signal.aborted)library=data}).catch(()=>{if(!controller.signal.aborted)failed=true})
    return ()=>controller.abort()
  })
  $effect(()=>{
    if(kind!=='performers')return
    const controller=new AbortController()
    for(const person of selected)if(!person.image_path&&!portraits[person.id]){
      sceneReader(controller.signal).performer(person.id).then(data=>{if(data&&!controller.signal.aborted)portraits[person.id]=data}).catch(()=>{})
    }
    return ()=>controller.abort()
  })
  function add(item:Named){if(!selected.some(t=>t.id===item.id))selected=[...selected,{id:item.id,name:item.name,image_path:item.image_path}]}
  function remove(id:string){selected=selected.filter(t=>t.id!==id)}
</script>
<section>
  <h3>{kind==='tags'?'Native tags':'Performers'}</h3>
  {#if kind==='tags'}
    <div class="chips">
      {#each selected as item (item.id)}<button aria-label={'Remove '+item.name} onclick={()=>remove(item.id)}>{item.name} ×</button>{/each}
    </div>
    <SearchChoice label="Native tags" {load} choose={item=>add(item)}/>
    {#if library}
      <details open><summary>Browse taxonomy</summary>
        <ReferenceTree kind="selection" selected="" change={()=>{}} categories={library.categories} {definitions} {artwork} selectedTags={selected.map(t=>t.id)} changeTag={id=>{const tag=library?.tags.find(t=>t.id===id);if(tag)add(tag)}} showKeys={false} showEligibleList={false}/>
      </details>
    {:else if failed}<Notice kind="error" message="Cannot load taxonomy."/>
    {/if}
  {:else}
    <div class="people">
      {#each selected as item (item.id)}
        <div class="person"><Card variant="character" title={item.name} meta="" image={portrait(portraits[item.id]??item)}>{#snippet art()}<Cover kind="character" id={'performer/'+item.id}/>{/snippet}</Card>
          <button class="remove" aria-label={'Remove '+item.name} title={'Remove '+item.name} onclick={()=>remove(item.id)}>×</button></div>
      {/each}
    </div>
    <SearchChoice label="Performers" {load} choose={add}>
      {#snippet option(person)}<PerformerChoice {person}/>{/snippet}
    </SearchChoice>
  {/if}
</section>
<style>
  section{margin-bottom:16px;min-width:0}
  h3{margin:8px 0}
  .chips,.people{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
  .chips button{font-size:12px;padding:4px 6px;min-height:0}
  .person{position:relative;width:84px;min-width:0}
  .remove{position:absolute;top:3px;right:3px;min-height:24px;min-width:24px;padding:0;background:var(--caption);color:var(--white)}
  summary{cursor:pointer;color:var(--accent);padding:6px 0}
</style>
