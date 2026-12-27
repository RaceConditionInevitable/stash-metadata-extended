<script lang="ts">
  import {onMount,tick} from 'svelte'
  import {z} from 'zod'
  import {characterLibrary} from '../../adapters/stash/characters'
  import {orders,results,type Entry,type Identity} from '../../core/characters'
  import {link,visit} from './gallery'
  import Portrait from './Portrait.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Notice from '../shared/Notice.svelte'
  import {usePreferences} from '../preferences'

  let {unknown}:{unknown:boolean}=$props()
  const prefs=usePreferences()
  const saved=z.object({
    search:z.string(),sort:z.enum(orders),size:z.number().min(100).max(460),list:z.boolean(),
    appearances:z.boolean(),status:z.enum(['all','identified','unknown','missing']),multiple:z.boolean(),
    page:z.int().positive(),limit:z.union([z.literal(2),z.literal(20),z.literal(50)]),
    y:z.number(),focus:z.string()
  }).safeParse(history.state?.gallery).data
  let search=$state(saved?.search??''),sort=$state<string>(saved?.sort??orders[0])
  let size=$state<number>(saved?.size??prefs.preferences.values.browse.character.size)
  let list=$state(saved?.list??(prefs.preferences.values.browse.character.view==='list'))
  let appearances=$state(saved?.appearances??false),multiple=$state(saved?.multiple??false)
  let status=$state<string>(saved?.status??'all'),page=$state(saved?.page??1),limit=$state<number>(saved?.limit??20)
  let data=$state.raw<{rows:Identity[],skipped:string[]}>(),error=$state(''),retry=$state(0),progress=$state('')
  let selected=$state(saved?.focus??'')
  let workspace:Workspace,heading:HTMLHeadingElement
  let grid=$state<HTMLDivElement>()
  const label=$derived(unknown?'Unknown Characters':'Character occurrences')
  const rows=$derived(results(data?.rows??[],{search,sort,status:unknown?'unknown':status,appearances,multiple}))
  const pages=$derived(Math.max(1,Math.ceil(rows.length/limit)))
  const current=$derived(Math.min(page,pages))
  const visible=$derived(rows.slice((current-1)*limit,current*limit))
  const active=$derived(visible.find(r=>link(r)===selected)??visible[0])
  const unit=$derived(appearances?(rows.length===1?'appearance':'appearances'):(rows.length===1?'character':'characters'))
  const count=$derived(Number(multiple)+Number(!unknown && status!=='all'))
  let previous=''
  let restore=saved
  onMount(()=>heading.focus({preventScroll:true}))
  function remember(focus:string,y:number) {
    const gallery={search,sort,size,list,appearances,status,multiple,page,limit,y,focus}
    history.replaceState({...history.state,gallery},'')
  }
  $effect(()=>{
    const key=JSON.stringify([search,sort,appearances,status,multiple,limit])
    if(previous && previous!==key) {page=1;restore=undefined}
    previous=key
    if(location.hash===(unknown?'#unknown-characters':'#characters/occurrences')) remember(restore?.focus??'',restore?.y??0)
  })
  $effect(()=>{
    retry
    const controller=new AbortController()
    error=''
    data=undefined
    progress=''
    async function load(){
      try {
        const library=await characterLibrary(controller.signal)
        const result=await library.scan((n,total)=>progress=n+' / '+total+' scenes')
        if(controller.signal.aborted) return
        data=result
        const back=restore
        restore=undefined
        await tick()
        if(controller.signal.aborted || !back) return
        const index=visible.findIndex(r=>link(r)===back.focus)
        grid?.querySelectorAll<HTMLButtonElement>('button.item')[Math.max(0,index)]?.focus({preventScroll:true})
        window.scrollTo(0,back.y)
      } catch(e) {
        if(!controller.signal.aborted) error=e instanceof Error && e.message.startsWith('Permission denied')
          ?e.message:'Cannot read the character library. Check access or retry after scene changes.'
      }
    }
    void load()
    return ()=>controller.abort()
  })
  function open(entry:Entry){
    remember(link(entry),window.scrollY)
    visit(entry,location.hash,1)
  }
  async function turn(next:number) {
    page=next
    await tick()
    grid?.querySelector<HTMLButtonElement>('button.item')?.focus()
  }
  function clear(){
    search=''
    status='all'
    multiple=false
    page=1
  }
</script>

<section>
  <div class="row">
    <h1 tabindex="-1" bind:this={heading}>{label}</h1>
    {#if data}<small aria-live="polite">{rows.length} {unit}</small>{/if}
    <select aria-label="Browse by" bind:value={appearances}>
      <option value={false}>Characters</option><option value={true}>Appearances</option>
    </select>
    <a href="#characters">All characters</a>
    {#if !unknown}<a href="#unknown-characters">Unknown characters</a>{/if}
  </div>
  <Workspace bind:this={workspace}>
    {#snippet filters()}
      {#if !unknown}
        <label>Identity
          <select bind:value={status}>
            <option value="all">All</option><option value="unknown">Unknown</option>
            <option value="identified">Identified</option><option value="missing">Missing performer</option>
          </select>
        </label>
      {/if}
      <label><input type="checkbox" bind:checked={multiple}/> Multiple appearances</label>
      <button onclick={clear}>Clear filters</button>
    {/snippet}
    {#snippet inspector()}
      {#if active}
        <Portrait entry={active}/>
        <p>{active.title} · Scene #{active.scene}</p>
        <p>{active.person?.name??(active.character.performerId?'Missing performer':'Local unknown')}</p>
        <p>{active.variants.map(a=>a.label).join(', ')}</p>
        <button data-primary onclick={()=>open(active)}>Open details</button>
      {:else}<p>No selection</p>{/if}
    {/snippet}
    <Toolbar {label} bind:search bind:sort sorts={orders} bind:list bind:size pagesOnly {count}
      filters={()=>workspace.show('Filters')} inspect={()=>workspace.show('Inspector')}/>
    {#if count || search}
      <div class="row">
        {#if !unknown && status!=='all'}<button onclick={()=>status='all'}>{status} ×</button>{/if}
        {#if multiple}<button onclick={()=>multiple=false}>Multiple appearances ×</button>{/if}
        <button onclick={clear}>Clear all</button>
      </div>
    {/if}
    {#if error}
      <Notice kind={error.startsWith('Permission')?'permission':'error'} message={error} retry={()=>retry++}/>
    {:else if !data}
      <Notice kind="loading" message={'Reading scenes… '+progress}/>
    {:else}
      {#if data.skipped.length}
        <Notice kind="partial" message={'Incomplete results. Invalid or mismatched scene data in '+data.skipped.length+' scenes.'}/>
        <details><summary>Skipped scenes</summary>
          {#each data.skipped as id}<a href={'#scenes/'+id}>Scene #{id}</a> {/each}
        </details>
      {/if}
      <div bind:this={grid}>
        <MediaGrid {size} {list}>
          {#each visible as entry (link(entry))}
            <Portrait {entry} {list} open={()=>open(entry)} selected={selected===link(entry)}
              select={()=>{selected=link(entry);void workspace.show('Inspector')}}/>
          {/each}
        </MediaGrid>
      </div>
      {#if !rows.length}
        <Notice kind="empty" message={search||count?'No matches.':appearances?'No appearances yet.':unknown?'No unknown characters.':'No local characters yet. Add one in a scene.'}/>
      {/if}
      <div class="row pager">
        <button disabled={current===1} onclick={()=>turn(current-1)}>Previous</button>
        <span>Page {current} of {pages}</span>
        <button disabled={current===pages} onclick={()=>turn(current+1)}>Next</button>
        <select aria-label="Items per page" bind:value={limit}>
          {#each [2,20,50] as n}<option value={n}>{n} per page</option>{/each}
        </select>
      </div>
    {/if}
  </Workspace>
</section>
<style>
  section {padding:var(--margin)}
  .row {display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
  .pager {margin-top:16px}
  label {display:block;margin-bottom:12px}
  small,p {color:var(--sub)}
  a {color:var(--accent)}
  details {margin:8px 0}
</style>
