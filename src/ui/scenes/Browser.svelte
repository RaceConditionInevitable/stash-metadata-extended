<script lang="ts">
  import {readRules} from "../../adapters/stash/rules"
  import {builtInConfig} from "../../core/questionnaire"
  import {tick,onMount} from 'svelte'
  import {z} from 'zod'
  import {poster} from './poster'
  import {sceneReader,sorts,title,type Filters} from '../../adapters/stash/scenes'
  import type {Scene} from '../../adapters/stash/probe'
  import {targets} from '../shared/media'
  import Card from '../shared/Card.svelte'
  import Notice from '../shared/Notice.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import Choices from './Choices.svelte'
  import Advanced from './Advanced.svelte'
  import Saved from './Saved.svelte'
  import {paths} from '../taxonomy/catalog'
  import {exactPage,MissingFilter,querySchema} from '../../adapters/stash/search'
  import {blank,describeCondition,expression,type Index} from '../../core/search'
  import Metadata from './Metadata.svelte'

  let {guided=false}:{guided?:boolean}=$props()
  let profile=$state(typeof history.state?.profile==='string'?history.state.profile:'quick')
  let available=$state(builtInConfig.profiles)
  $effect(()=>{if(guided){const c=new AbortController();void readRules(c.signal).then(config=>{available=config.profiles}).catch(()=>{});return ()=>c.abort()}})
  const names=z.array(z.object({id:z.string().regex(/^[1-9]\d*$/),name:z.string()}))
  const nativeFilters=z.object({tags:names,performers:names})
  const saved=z.object({
    advanced:expression.optional(),editing:expression.optional(),fromSaved:z.boolean().optional(),
    search:z.string(),sort:z.enum(sorts),applied:nativeFilters,draft:nativeFilters,page:z.int().positive().max(100000000),
    limit:z.union([z.literal(2),z.literal(5),z.literal(20),z.literal(50)]),
    size:z.number().min(100).max(460),list:z.boolean(),inspectOnClick:z.boolean().default(false),y:z.number(),focus:z.string()
  }).safeParse(history.state?.scenes).data
  let search=$state(saved?.search??''),sort=$state<string>(saved?.sort??sorts[0])
  let page=$state(saved?.page??1),limit=$state<number>(saved?.limit??20)
  let list=$state(saved?.list??false),size=$state(saved?.size??targets.scene)
  let draft=$state<Filters>(saved?.draft??{tags:[],performers:[]})
  let applied=$state<Filters>(saved?.applied??{tags:[],performers:[]})
  let advanced=$state(saved?.advanced??blank()),editing=$state(saved?.editing??blank())
  let showAdvanced=$state(!!saved?.editing?.terms.length)
  let fromSaved=$state(saved?.fromSaved??false),saving=$state(false),progress=$state('')
  let result=$state.raw<{count:number,scenes:Scene[],incomplete?:number,index?:Index}>(),error=$state(''),retry=$state(0)
  let workspace:Workspace,heading:HTMLHeadingElement
  let active=$state(''),inspectOnClick=$state(saved?.inspectOnClick??false)
  const row=$derived(result?.scenes.find(r=>r.id===active)??result?.scenes[0])
  const count=$derived(applied.tags.length+applied.performers.length+advanced.terms.length)
  const kinds=['tags','performers'] as const
  let restore=saved
  onMount(()=>heading.focus({preventScroll:true}))

  function remember(focus:string,y:number) {
    const scenes=$state.snapshot({advanced,editing,fromSaved,search,sort,applied,draft,page,limit,size,list,inspectOnClick,y,focus})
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

<Workspace bind:this={workspace}>
  {#snippet filters()}
    {#if !guided}
      <button aria-expanded={showAdvanced} onclick={()=>showAdvanced=!showAdvanced}>Contextual search ({editing.terms.length})</button>
      {#if showAdvanced}<Advanced bind:query={editing}/>{/if}
    {/if}
    <p>Match every selected native tag and performer.</p>
    {#each kinds as kind}
      <Choices {kind} bind:selected={draft[kind]}/>
    {/each}
    <div class="row actions">
      <button data-primary onclick={()=>{advanced=$state.snapshot(editing);applied=$state.snapshot(draft);void workspace.close()}}>Apply filters</button>
      <button onclick={()=>{editing=blank();draft={tags:[],performers:[]}}}>Clear draft</button>
    </div>
  {/snippet}
  {#snippet inspector()}
    {#if row}
      <h2>{title(row)}</h2>
      <div class="row">
        <button data-primary onclick={()=>details(row!.id)}>{guided?'Start tagging':'Open details'}</button>
      </div>
      <Metadata {row}/>
    {:else}<p>Choose a scene from the results.</p>{/if}
  {/snippet}
  <section>
    <div class="row">
      <h1 bind:this={heading} tabindex="-1">{guided?'Guided Tagger':'Scenes'}</h1>
      {#if guided}
        <label>Profile <select bind:value={profile}>{#each available as p}<option value={p.id}>{p.label}</option>{/each}</select></label>
        <span>Choose a scene to start or resume.</span>
      {/if}
      {#if result}<span role="status">{result.count} {result.count===1?'result':'results'}</span>{/if}
    </div>
    <Toolbar label="Scenes" {sorts} pagesOnly bind:search bind:sort bind:list bind:size {count}
      filters={()=>workspace.show('Filters')} inspect={()=>workspace.show('Inspector')}>
      {#snippet options()}
        <label><input type="checkbox" bind:checked={inspectOnClick}/> Inspect on click</label>
      {/snippet}
    </Toolbar>
    <div class="row">
      {#each kinds as kind}
        {#each applied[kind] as item}
          <button onclick={()=>{
            applied[kind]=applied[kind].filter(x=>x.id!==item.id)
            draft[kind]=draft[kind].filter(x=>x.id!==item.id)
          }}>{kind==='tags'?'Tag':'Performer'} · {item.name} ×</button>
        {/each}
      {/each}
      {#if advanced.terms.length}
        <span>{advanced.scope} · {advanced.quantifier} · {advanced.op.toUpperCase()}</span>
        {#each advanced.terms as t,i}
          <button onclick={()=>{
            const at=editing.terms.findIndex(x=>JSON.stringify(x)===JSON.stringify(t))
            if(at>=0) editing.terms.splice(at,1)
            advanced.terms.splice(i,1)
          }}>{describeCondition(t,result?.index)} ×</button>
        {/each}
      {/if}
      {#if !guided}<button aria-expanded={saving} onclick={()=>saving=!saving}>Save search</button>{/if}
      {#if search||count}<button onclick={clear}>Clear all</button>{/if}
      <select aria-label="Scenes per page" bind:value={limit}>
        {#each [2,5,20,50] as n}<option value={n}>{n} per page</option>{/each}
      </select>
      <button disabled={page===1} onclick={()=>page--}>Previous</button>
      <span>Page {page}{result?' of '+Math.max(page,Math.ceil(result.count/limit)):''}</span>
      <button disabled={!result||page*limit>=result.count} onclick={()=>page++}>Next</button>
    </div>
    {#if saving}
      <Saved query={querySchema.parse({version:1,search,sort,advanced,...nativeFilters.parse(applied)})}/>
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
  </section>
</Workspace>
<style>
  section {padding:var(--margin)}
  .row {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
  .actions {position:sticky;bottom:0;background:var(--panel);padding:8px 0;border-top:1px solid var(--line)}
  label {display:flex;align-items:center;gap:8px;min-height:var(--control);font-size:13px;cursor:pointer}
  h2 {margin-bottom:12px}
  span,p {color:var(--sub);font-size:13px}
  [id^=scene-] {min-width:0}
</style>
