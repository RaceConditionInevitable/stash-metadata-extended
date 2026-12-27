<script lang="ts">
  import {onMount,tick} from 'svelte'
  import {z} from 'zod'
  import {performerRepository} from '../../adapters/stash/performers'
  import {characterLibrary} from '../../adapters/stash/characters'
  import type {PerformerProfile} from '../../adapters/stash/probe'
  import {genders,normalizeGender} from '../../core/gender'
  import {performerLink} from '../../plugin/routes'
  import GlobalCard from './GlobalCard.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Notice from '../shared/Notice.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import {usePreferences} from '../preferences'

  const sorts=['Name A–Z','Name Z–A','Most native scenes']
  const prefs=usePreferences()
  const saved=z.object({
    search:z.string(),sort:z.string(),gender:z.string(),tag:z.string(),membership:z.string(),
    list:z.boolean(),size:z.number().min(100).max(460),page:z.int().positive(),selected:z.string(),y:z.number()
  }).safeParse(history.state?.globalCharacters).data
  let search=$state(saved?.search??''),sort=$state(saved&&sorts.includes(saved.sort)?saved.sort:sorts[0])
  let gender=$state(saved?.gender??''),tag=$state(saved?.tag??''),membership=$state(saved?.membership??'')
  let list=$state(saved?.list??(prefs.preferences.values.browse.character.view==='list'))
  let size=$state<number>(saved?.size??prefs.preferences.values.browse.character.size)
  let page=$state(saved?.page??1),selected=$state(saved?.selected??'')
  let workspace:Workspace,heading:HTMLElement
  let grid=$state<HTMLDivElement>()
  let people=$state.raw<PerformerProfile[]>(),counts=$state.raw<Map<string,number>>()
  let skipped=$state<string[]>([]),error=$state(''),countsError=$state(''),retry=$state(0)
  const tags=$derived([...new Map(people?.flatMap(person=>person.tags.map(row=>[row.id,row.name] as const))).entries()]
    .sort((a,b)=>a[1].localeCompare(b[1],'en')))
  const rows=$derived((people??[]).filter(person=>{
    const text=search.trim().toLowerCase()
    return (!gender||(normalizeGender(person.gender)??'unknown')===gender)&&(!tag||person.tags.some(t=>t.id===tag))&&
      (!membership||(membership==='none')===(person.scene_count===0))&&
      [person.name,...person.alias_list,person.details??''].some(value=>value.toLowerCase().includes(text))
  }).sort((a,b)=>(sort===sorts[2]?b.scene_count-a.scene_count:0)||
    a.name.localeCompare(b.name,'en')*(sort===sorts[1]?-1:1)||a.id.localeCompare(b.id,'en',{numeric:true})))
  const pages=$derived(Math.max(1,Math.ceil(rows.length/20)))
  const current=$derived(Math.min(page,pages))
  const visible=$derived(rows.slice((current-1)*20,current*20))
  const active=$derived(visible.find(p=>p.id===selected)??visible[0])
  const filterCount=$derived(Number(!!gender)+Number(!!tag)+Number(!!membership))
  let query=''
  $effect(()=>{
    const next=JSON.stringify([search,sort,gender,tag,membership])
    if(query&&next!==query) page=1
    query=next
  })
  onMount(()=>heading.focus({preventScroll:true}))
  $effect(()=>{
    retry
    const controller=new AbortController()
    const {signal}=controller
    error=countsError=''
    performerRepository(signal).all().then(async rows=>{
      if(signal.aborted)return
      people=rows
      await tick()
      if(signal.aborted||!saved)return
      const index=Math.max(0,visible.findIndex(p=>p.id===selected))
      grid?.querySelector<HTMLButtonElement>(`[data-record="${index}"] .item`)?.focus({preventScroll:true})
      window.scrollTo(0,saved.y)
    }).catch(e=>{if(!signal.aborted)error=e.message})
    characterLibrary(signal).then(repo=>repo.scan(()=>{})).then(result=>{
      if(signal.aborted)return
      const byId=new Map<string,number>()
      for(const row of result.rows) if(row.character.performerId)
        byId.set(row.character.performerId,(byId.get(row.character.performerId)??0)+row.variants.length)
      counts=byId;skipped=result.skipped
    }).catch(()=>{if(!signal.aborted)countsError='Scene occurrence counts are unavailable.'})
    return ()=>controller.abort()
  })
  function meta(person:PerformerProfile) {
    const n=counts?.get(person.id)??0
    const appearances=counts?`${n}${skipped.length?'+':''} appearances`:
      countsError?'Appearances unavailable':'Reading appearances…'
    return `${person.scene_count} native scenes · ${appearances}`
  }
  function open(person:PerformerProfile) {
    history.replaceState({...history.state,globalCharacters:{search,sort,gender,tag,membership,list,size,page,selected:person.id,y:window.scrollY}},'')
    history.pushState({fromCharacterLibrary:true},'',performerLink(person.id))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
</script>
<section>
  <div class="row"><h1 tabindex="-1" bind:this={heading}>Characters</h1>{#if people}<small>{rows.length} global characters</small>{/if}
    <a href="#characters/occurrences">Browse scene occurrences and appearances</a>
    <a href="#unknown-characters">Unknown Characters</a>
  </div>
  <Workspace bind:this={workspace}>
    {#snippet filters()}
      <label>Gender <select bind:value={gender}><option value="">All</option><option value="unknown">Not recorded</option>
        {#each Object.entries(genders) as [key,label]}<option value={key}>{label}</option>{/each}
      </select></label>
      <label>General character tag <select bind:value={tag}><option value="">All</option>
        {#each tags as [key,label]}<option value={key}>{label} (#{key})</option>{/each}
      </select></label>
      <label>Scene association <select bind:value={membership}><option value="">All</option><option value="linked">Has native scenes</option><option value="none">No native scenes</option></select></label>
      <button onclick={()=>{gender='';tag='';membership=''}}>Clear filters</button>
    {/snippet}
    {#snippet inspector()}
      {#if active}
        <GlobalCard person={active} meta={meta(active)}/>
        {#if active.alias_list.length}<p>{active.alias_list.join(' · ')}</p>{/if}
        {#if active.details}<p>{active.details}</p>{/if}
        <button data-primary onclick={()=>open(active)}>Open details</button>
      {:else}<p>No selection.</p>{/if}
    {/snippet}
    <Toolbar label="Characters" bind:search bind:sort {sorts} bind:list bind:size pagesOnly count={filterCount}
      filters={()=>workspace.show('Filters')} inspect={()=>workspace.show('Inspector')}/>
    {#if error}<Notice kind="error" message={error} retry={()=>retry++}/>
    {:else if !people}<Notice kind="loading" message="Reading the native character library…"/>
    {:else}
      {#if countsError}<Notice kind="partial" message={countsError}/>{/if}
      {#if skipped.length}
        <details><summary>Appearance counts incomplete · {skipped.length} scenes need attention</summary>
          {#each skipped as id}<a href={'#scenes/'+id}>Scene #{id}</a> {/each}
        </details>
      {/if}
      <div bind:this={grid}><MediaGrid {size} {list}>
        {#each visible as person,index (person.id)}
          <div data-record={index}><GlobalCard {person} {list} meta={meta(person)} open={()=>open(person)}
            selected={selected===person.id} select={()=>{selected=person.id;void workspace.show('Inspector')}}/></div>
        {:else}<Notice kind="empty" message="No matching global characters."/>
        {/each}
      </MediaGrid></div>
      <div class="row pager">
        <button disabled={current===1} onclick={()=>page=current-1}>Previous</button>
        <span>Page {current} of {pages}</span>
        <button disabled={current===pages} onclick={()=>page=current+1}>Next</button>
      </div>
    {/if}
  </Workspace>
</section>
<style>
  section{padding:var(--margin)}.row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
  .pager{margin-top:16px}label,details{display:block;margin:10px 0}small,p{color:var(--sub)}a{color:var(--accent)}
</style>
