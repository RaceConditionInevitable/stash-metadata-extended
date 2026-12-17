<script lang="ts">
  import { tick } from 'svelte'
  import Card from '../shared/Card.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import Notice from '../shared/Notice.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import { targets } from '../shared/media'
  import Artwork from './Artwork.svelte'
  import {collections,tags,type Item,type Kind} from './fixtures'

  let {kind,label,detail,shown}:{shown:boolean,kind:Kind,label:string,detail:(item:Item)=>void}=$props()
  let workspace:Workspace
  let size=$state(310)
  $effect(()=>{size=targets[kind]})
  let list=$state(false)
  let paged=$state(false)
  let page=$state(1)
  let search=$state('')
  let sort=$state('Default')
  let selected=$state.raw<Item>()
  let branch=$state<Item>()
  let active=$state<string[]>([])
  let draft=$state<string[]>([])
  let context=$state('Same appearance')
  let notes=$state<Record<string,string>>({})
  const choices=$derived(kind==='tag'?['Music style','Flow / progression']:['In rotation','Reviewed'])
  const source=$derived(branch?tags.filter(t=>t.group===branch?.group):collections[kind])
  const matches=$derived.by(()=>{
    const items=source.filter(t=>t.title.toLowerCase().includes(search.trim().toLowerCase()) &&
      active.every(condition=>kind==='tag'?
        (condition===choices[0]?t.group?.startsWith('music/style/'):t.group==='audiovisual/flow-progression'):
        (condition===choices[0]?t.index%4!==3:t.index%3!==2)))
    if(sort!=='Default') items.sort((a,b)=>(sort==='A–Z'?1:-1)*a.title.localeCompare(b.title))
    return items
  })
  let pages=$derived(Math.max(1,Math.ceil(matches.length/24)))
  let visible=$derived(paged?matches.slice((page-1)*24,page*24):matches)
  let current=$derived(selected ?? visible[0])
  $effect(()=>{if(page>pages) page=pages})
  function apply() { active=[...draft];page=1 }
  function clear(value?:string) {
    active=value?active.filter(v=>v!==value):[]
    draft=value?draft.filter(v=>v!==value):[]
    page=1
  }
  function inspect(item:Item) {
    selected=item
    void workspace.show('Inspector')
  }
  async function openDetails(item:Item) {
    // Restore the collection trigger before the detail view records return focus.
    await workspace.close()
    detail(item)
  }
  async function enter(item?:Item) {
    branch=item
    selected=undefined
    search=''
    page=1
    await tick()
    window.scrollTo(0,0)
  }
</script>

<Workspace bind:this={workspace} visible={shown}>
  {#snippet filters()}
    <h3>Quick filters</h3>
    {#each choices as choice}
      <label class="choice"><input type="checkbox" value={choice} bind:group={draft}/>{choice}</label>
    {/each}
    <hr/>
    <h3>Contextual conditions</h3>
    <p>Layout preview only · No query execution</p>
    <label>Match on<select bind:value={context}><option>Same appearance</option><option>Same character</option></select></label>
    <label>Character<select disabled><option>Any character</option></select></label>
    <label>Has tag<select disabled><option>Glasses</option></select></label>
    <hr/>
    <button data-primary onclick={apply}>Apply</button>
    <button onclick={()=>clear()}>Clear</button>
  {/snippet}
  {#snippet inspector()}
    {#if current}
      <Artwork item={current}/>
      <h3>{current.title}</h3>
      <p>{current.meta}</p>
      {#if current.description}<p>{current.description}</p>{/if}
      <button data-primary onclick={()=>openDetails(current)}>Open details →</button>
      <hr/>
      <label>Draft note
        <textarea rows="3" bind:value={notes[current.id]} placeholder="Fixture only"></textarea>
      </label>
      {#if notes[current.id]}
        <p>Unsaved · Kept until reload</p>
        <button onclick={()=>{if(current) notes[current.id]=''}}>Discard note</button>
      {/if}
    {:else}
      <Notice kind="empty" message="Select an item to inspect."/>
    {/if}
  {/snippet}
  <section>
    <div class="title">
      <h1>{label}</h1><span>{matches.length} items</span>
    </div>
    {#if kind==='category'}
      <nav aria-label="Category path">Music / <button onclick={()=>enter()}>Style</button>
        {#if branch} / {branch.title}{/if}
      </nav>
    {/if}
    <Toolbar {label} bind:search bind:sort bind:list bind:size bind:paged count={active.length}
      filters={()=>workspace.show('Filters')} inspect={()=>workspace.show('Inspector')}/>
    {#if active.length}
      <div class="summary">
        {#each active as condition}
          <button aria-label={'Remove '+condition} onclick={()=>clear(condition)}>{condition} ×</button>
        {/each}
        <button onclick={()=>clear()}>Clear all</button>
      </div>
    {/if}
    {#if paged}
      <div class="summary">
        <button disabled={page<=1} onclick={()=>page--}>Previous</button>
        Page {page} of {pages}
        <button disabled={page>=pages} onclick={()=>page++}>Next</button>
      </div>
    {/if}
    <MediaGrid {size} {list}>
      {#each visible as item (item.id)}
        <Card {...item} {list} selected={selected?.id===item.id}
          select={()=>selected=selected?.id===item.id?undefined:item}
          open={()=>item.variant==='category'?enter(item):inspect(item)}>
          {#snippet art()}<Artwork {item}/>{/snippet}
        </Card>
      {:else}
        <Notice kind="empty" message="No matching fixtures."/>
      {/each}
    </MediaGrid>
  </section>
</Workspace>

<style>
  section { padding:var(--margin) }
  .title,.summary { display:flex; align-items:center; gap:12px; margin-bottom:12px; flex-wrap:wrap }
  .title span,p { color:var(--sub); font-size:12px }



  nav { color:var(--sub); margin-bottom:8px }
  nav button { color:var(--accent); background:none; border:none; padding:0 }
  .summary button { background:var(--raised); min-height:28px }
  h3 { font-size:14px; margin:8px 0 }
  label { display:grid; gap:4px; margin:12px 0 }
  .choice { display:flex; gap:8px; align-items:center }
  hr { border:0; border-top:1px solid var(--line); margin:16px 0 }
</style>
