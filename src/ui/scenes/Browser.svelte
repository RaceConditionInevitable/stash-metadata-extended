<script lang="ts">
  import {readRules} from "../../adapters/stash/rules"
  import {builtInConfig} from "../../core/questionnaire"
  import {tick,onMount} from 'svelte'
  import {z} from 'zod'
  import {poster} from './poster'
  import {sceneReader,sorts,title,type Filters} from '../../adapters/stash/scenes'
  import type {Scene} from '../../adapters/stash/probe'
  import {preferredProfile} from '../../core/preferences'
  import {usePreferences} from '../preferences'
  import Card from '../shared/Card.svelte'
  import Notice from '../shared/Notice.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import FilterChoices from './FilterChoices.svelte'
  import Advanced from './Advanced.svelte'
  import Saved from './Saved.svelte'
  import {paths} from '../taxonomy/catalog'
  import {exactPage,MissingFilter,querySchema,type Query} from '../../adapters/stash/search'
  import {blank,describeCondition,describeScope,expression,type Index,type SearchTrace} from '../../core/search'
  import Metadata from './Metadata.svelte'

  let {guided=false}:{guided?:boolean}=$props()
  const prefs=usePreferences()
  const historyProfile=typeof history.state?.profile==='string'?history.state.profile:undefined
  let profileTouched=!!historyProfile
  let profile=$state(historyProfile??prefs.preferences.values.tagging.profile)
  let available=$state(builtInConfig.profiles)
  $effect(()=>{if(guided){
    const c=new AbortController()
    void readRules(c.signal).then(config=>{
      if(c.signal.aborted)return
      available=config.profiles
      if(!profileTouched)profile=preferredProfile(prefs.preferences.values.tagging.profile,config.profiles)
      else if(!config.profiles.some(p=>p.id===profile))profile=preferredProfile(profile,config.profiles)
    }).catch(()=>{})
    return ()=>c.abort()
  }})
  const names=z.array(z.object({id:z.string().regex(/^[1-9]\d*$/),name:z.string()}))
  const nativeFilters=z.object({tags:names,performers:names})
  const saved=z.object({
    advanced:expression.optional(),editing:expression.optional(),showAdvanced:z.boolean().optional(),fromSaved:z.boolean().optional(),
    search:z.string(),sort:z.enum(sorts),applied:nativeFilters,draft:nativeFilters,page:z.int().positive().max(100000000),
    limit:z.union([z.literal(2),z.literal(5),z.literal(20),z.literal(50)]),
    size:z.number().min(100).max(460),list:z.boolean(),inspectOnClick:z.boolean().default(false),y:z.number(),focus:z.string()
  }).safeParse(history.state?.scenes).data
  let search=$state(saved?.search??''),sort=$state<string>(saved?.sort??sorts[0])
  let page=$state(saved?.page??1),limit=$state<number>(saved?.limit??20)
  let list=$state(saved?.list??(prefs.preferences.values.browse.scene.view==='list'))
  let size=$state<number>(saved?.size??prefs.preferences.values.browse.scene.size)
  let draft=$state<Filters>(saved?.draft??{tags:[],performers:[]})
  let applied=$state<Filters>(saved?.applied??{tags:[],performers:[]})
  let advanced=$state(saved?.advanced??blank()),editing=$state(saved?.editing??blank())
  let showAdvanced=$state(saved?.showAdvanced??!!saved?.editing?.terms.length)
  let fromSaved=$state(saved?.fromSaved??false),savedPanel=$state<'save'|'load'>(),progress=$state('')
  let result=$state.raw<{count:number,scenes:Scene[],incomplete?:number,index?:Index,explanations?:Record<string,SearchTrace>}>(),error=$state(''),retry=$state(0)
  let workspace:Workspace,heading:HTMLHeadingElement
  let active=$state(''),inspectOnClick=$state(saved?.inspectOnClick??false)
  const row=$derived(result?.scenes.find(r=>r.id===active)??result?.scenes[0])
  const dirty=$derived(JSON.stringify([editing,draft])!==JSON.stringify([advanced,applied]))
  const match=$derived(row?result?.explanations?.[row.id]:undefined)
  const count=$derived(applied.tags.length+applied.performers.length+advanced.terms.length)
  const kinds=['tags','performers'] as const
  let restore=saved
  onMount(()=>heading.focus({preventScroll:true}))

  function remember(focus:string,y:number) {
    const scenes=$state.snapshot({advanced,editing,showAdvanced,fromSaved,search,sort,applied,draft,page,limit,size,list,inspectOnClick,y,focus})
    history.replaceState({...history.state,scenes,profile},'')
  }
  // Persist controls on refresh. Capture exact scroll and focus before opening details.
  $effect(()=>{
    if(location.hash===(guided?'#guided-tagger':'#scenes')) remember(restore?.focus??'',restore?.y??0)
  })
  function details(id:string) {
    remember(id,window.scrollY)
    history.pushState({smxDetail:id,smxSteps:1,smxGuided:guided,profile},'',(guided?'#guided-tagger/':'#scenes/')+encodeURIComponent(id))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function clear(){
    advanced=blank();editing=blank();fromSaved=false
    search=''
    draft={tags:[],performers:[]}
    applied={tags:[],performers:[]}
    page=1
  }
  function loadSearch(item:Query) {
    const query=querySchema.parse(item)
    search=query.search
    sort=query.sort
    advanced=structuredClone(query.advanced)
    editing=structuredClone(query.advanced)
    applied=structuredClone({tags:query.tags,performers:query.performers})
    draft=structuredClone({tags:query.tags,performers:query.performers})
    showAdvanced=advanced.terms.length>0
    fromSaved=true
    page=1
    active=''
    restore=undefined
    savedPanel=undefined
    retry++
  }
  function duration(seconds:number) {
    const n=Math.floor(seconds)
    return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  }

  let previous=''
  $effect(()=>{
    const key=JSON.stringify([search,sort,applied,limit,advanced,fromSaved])
    if(previous && previous!==key) {page=1; restore=undefined}
    previous=key
    const criteria={search,sort,page,limit,...applied}
    const query=$state.snapshot(advanced),verify=fromSaved
    progress=''
    retry
    const controller=new AbortController()
    error=''
    result=undefined
    const timer=setTimeout(async()=>{
      try {
        const data=query.terms.length||verify?
          await exactPage(criteria,query,paths,controller.signal,(n,total)=>progress='Checked '+n+' of '+total):
          await sceneReader(controller.signal).page(criteria)
        if(controller.signal.aborted) return
        result=data
        const back=restore
        restore=undefined
        if(back) {
          active=back.focus
          await tick()
          if(controller.signal.aborted) return
          document.getElementById('scene-'+back.focus)?.querySelector('button')?.focus({preventScroll:true})
          window.scrollTo(0,back.y)
        }
      } catch(e) {
        if(!controller.signal.aborted) error=e instanceof MissingFilter?'Missing tag, role, category or performer. Remove the condition or clear filters.':e instanceof Error && e.message.startsWith('Permission')?e.message:'Unable to load scenes.'
      }
    },search?220:0)
    return ()=>{clearTimeout(timer);controller.abort()}
  })
</script>

<Workspace bind:this={workspace} expanded={showAdvanced&&!guided}>
  {#snippet filters()}
    <div class="filter-status"><strong>{dirty?'Unapplied changes':'Filters applied'}</strong><small>{count} applied conditions</small></div>
    {#if !guided}
      <button aria-expanded={showAdvanced} onclick={()=>showAdvanced=!showAdvanced}>Contextual search ({editing.terms.length})</button>
      {#if showAdvanced}<Advanced bind:query={editing}/>{/if}
    {/if}
    <h3>Native quick filters</h3><p>Match every selected native tag and performer.</p>
    {#each kinds as kind}
      <FilterChoices {kind} bind:selected={draft[kind]}/>
    {/each}
    <div class="row actions">
      <button data-primary onclick={()=>{advanced=$state.snapshot(editing);applied=$state.snapshot(draft);void workspace.close()}}>Apply filters</button>
      <button onclick={()=>{editing=blank();draft={tags:[],performers:[]}}}>Clear draft</button>
    </div>
  {/snippet}
  {#snippet inspector()}
    {#if row}
      <div class="smx-inspector-art smx-inspector-art--scene smx-media-well smx-media-well--scene">
        <img alt="" use:poster={{id:row.id,raw:row.paths.screenshot}}/>
      </div>
      <h2 class="smx-section-title">{title(row)}</h2>
      <Metadata {row}/>
      {#if match}
        <section class="match" aria-label="Match explanation">
          <h3>Why this scene matches</h3>
          <p>{advanced.quantifier==='none'?'No context satisfies the condition group':advanced.quantifier==='every'?'Every context satisfies the condition group':'At least one context satisfies the condition group'}</p>
          {#each match.contexts.filter(c=>advanced.quantifier==='none'||c.result===true) as ctx}
            <article><strong>{ctx.label}</strong><small>{ctx.result===true?'Matches':ctx.result===false?'Does not match':'Evidence incomplete'}</small>
              {#each ctx.conditions as term,i}
                <div class="reason"><b>{term.result===true?'✓':term.result===false?'×':'?'} {describeCondition(advanced.terms[i],result?.index)}</b>
                  {#each term.evidence as item}<small>{item.label} · {item.reason}</small>{/each}
                </div>
              {/each}
            </article>
          {/each}
        </section>
      {/if}
      <div class="smx-actions">
        <button data-primary onclick={()=>details(row!.id)}>{guided?'Start tagging':'Open details'}</button>
      </div>
    {:else}<p class="smx-meta">Choose a scene from the results.</p>{/if}
  {/snippet}
  <section class="smx-page">
    <header class="smx-page-head">
      <div class="smx-title-block">
        <div class="smx-title-row">
          <h1 bind:this={heading} tabindex="-1" class="smx-page-title">{guided?'Guided Tagger':'Scenes'}</h1>
          {#if result}<span class="smx-meta smx-numeric" role="status">{result.count} {result.count===1?'result':'results'}</span>{/if}
        </div>
        {#if guided}
          <div class="smx-actions guided-context">
            <label class="smx-meta">Profile <select bind:value={profile} onchange={()=>profileTouched=true}>{#each available as p}<option value={p.id}>{p.label}</option>{/each}</select></label>
            <span class="smx-meta">Choose a scene to start or resume.</span>
          </div>
        {/if}
      </div>
      {#if !guided}
        <div class="smx-actions">
          <button aria-expanded={savedPanel==='save'} onclick={()=>savedPanel=savedPanel==='save'?undefined:'save'}>Save search</button>
          <button aria-expanded={savedPanel==='load'} onclick={()=>savedPanel=savedPanel==='load'?undefined:'load'}>Load Search</button>
        </div>
      {/if}
    </header>
    <Toolbar label="Scenes" {sorts} pagesOnly bind:search bind:sort bind:list bind:size {count}
      filters={()=>workspace.show('Filters')} inspect={()=>workspace.show('Inspector')}>
      {#snippet options()}
        {#if !guided}<button onclick={()=>{showAdvanced=true;void workspace.show('Filters')}}>Advanced search</button>{/if}
        <label><input type="checkbox" bind:checked={inspectOnClick}/> Inspect on click</label>
      {/snippet}
    </Toolbar>
    {#if savedPanel==='save'}
      <Saved query={querySchema.parse({version:1,search,sort,advanced,...nativeFilters.parse(applied)})}/>
    {:else if savedPanel==='load'}
      <Saved onLoad={loadSearch}/>
    {/if}
    {#if search||count}
      <div class="smx-applied" role="group" aria-label="Applied filters and search">
        {#each kinds as kind}
          {#each applied[kind] as item}
            <button onclick={()=>{
              applied[kind]=applied[kind].filter(x=>x.id!==item.id)
              draft[kind]=draft[kind].filter(x=>x.id!==item.id)
            }}>{kind==='tags'?'Tag':'Performer'} · {item.name} ×</button>
          {/each}
        {/each}
        {#if search}<button onclick={()=>search=''}>Search · {search} ×</button>{/if}
        {#if advanced.terms.length}
          <span class="smx-meta">{describeScope(advanced)}</span>
          {#each advanced.terms as t,i}
            <button onclick={()=>{
              const at=editing.terms.findIndex(x=>JSON.stringify(x)===JSON.stringify(t))
              if(at>=0) editing.terms.splice(at,1)
              advanced.terms.splice(i,1)
            }}>{describeCondition(t,result?.index)} ×</button>
          {/each}
        {/if}
        <button onclick={clear}>Clear all</button>
      </div>
    {/if}
    {#if result?.incomplete!==undefined}
      <Notice kind={result.incomplete?'partial':'success'} message={result.incomplete?
        'Incomplete · '+result.incomplete+' scenes with missing, invalid or unknown evidence.':'Exact results'}/>
    {/if}
    {#if error}
      <Notice kind="error" message={error} retry={()=>retry++}/>
    {:else if !result}
      <Notice kind="loading" message={progress||'Loading scenes…'}/>
    {:else if !result.scenes.length}
      <Notice kind="empty" message={page>1?'No scenes on this page. Try the previous page.':'No scenes found.'}/>
    {:else}
      {#if result.scenes.length<Math.min(limit,result.count-(page-1)*limit)}
        <Notice kind="partial" message="Incomplete page." retry={()=>retry++}/>
      {/if}
      <MediaGrid {size} {list}>
        {#each result.scenes as item (item.id)}
          {@const file=item.files[0]}
          <div id={'scene-'+item.id}>
            <Card variant="scene" {list} title={title(item)}
              duration={file?duration(file.duration):undefined}
              meta={[item.date,file?file.height+'p':'No file',item.performers.map(p=>p.name).join(', ')].filter(Boolean).join(' · ')}
              open={()=>{
                if(!inspectOnClick) return details(item.id)
                active=item.id
                void workspace.show('Inspector')
              }}>
              {#snippet art()}<img alt="" use:poster={{id:item.id,raw:item.paths.screenshot}}/>{/snippet}
            </Card>
          </div>
        {/each}
      </MediaGrid>
    {/if}
    <div class="smx-pager">
      <select aria-label="Scenes per page" bind:value={limit}>
        {#each [2,5,20,50] as n}<option value={n}>{n} per page</option>{/each}
      </select>
      <button disabled={page===1} onclick={()=>page--}>Previous</button>
      <span class="smx-meta smx-numeric">Page {page}{result?' of '+Math.max(page,Math.ceil(result.count/limit)):''}</span>
      <button disabled={!result||page*limit>=result.count} onclick={()=>page++}>Next</button>
    </div>
  </section>
</Workspace>
<style>
  .filter-status{display:flex;justify-content:space-between;align-items:center;gap:var(--space-2);margin-bottom:var(--space-2)}
  .filter-status small{color:var(--sub)}
  .match{padding:0;margin:var(--space-3) 0}
  .match article{padding:var(--space-2);border:var(--border-width) solid var(--line);margin:var(--space-2) 0}
  .match small{display:block;color:var(--sub);font-size:var(--text-meta);line-height:var(--leading-meta)}
  .match p{color:var(--sub);font-size:var(--text-meta);line-height:var(--leading-meta);margin:0 0 var(--space-2)}
  .reason{border-top:var(--border-width) solid var(--line);padding:var(--space-1) 0;margin-top:var(--space-1)}
  .reason b{font-size:var(--text-control);font-weight:var(--weight-medium)}
  .row{display:flex;align-items:center;gap:var(--space-2);flex-wrap:wrap;margin-bottom:var(--space-3)}
  .match + .smx-actions{margin-top:var(--space-3)}
  .actions {position:sticky;bottom:0;background:var(--panel);padding:var(--space-2) 0;border-top:var(--border-width) solid var(--line)}
  label {display:flex;align-items:center;gap:var(--space-2);min-height:var(--control);font-size:var(--text-control);cursor:pointer}
  .guided-context {margin-top:var(--space-2)}
  h2 {margin-bottom:var(--space-3)}
  [id^=scene-] {min-width:0}
</style>
