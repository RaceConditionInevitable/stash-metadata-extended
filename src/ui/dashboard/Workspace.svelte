<script lang="ts">
  import {onDestroy,untrack} from 'svelte'
  import {paths} from '../taxonomy/catalog'
  import {queueState,progressRows,stageOrganized,type Queue,type ProgressRow} from '../../adapters/stash/queue'
  import {readRules} from '../../adapters/stash/rules'
  import {addCompleteness,emptyCompleteness,percent,type Completeness} from '../../core/completeness'
  import {dashboardSections} from './config'
  import Notice from '../shared/Notice.svelte'
  import Review from '../shared/Review.svelte'
  import Card from '../shared/Card.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import {poster} from '../scenes/poster'
  import {navigateEditor} from '../../plugin/routes'

  let {hash,guard}:{hash:string,guard:(value:boolean)=>void}=$props()
  const dashboard=$derived(!hash.startsWith('#queue'))
  const controller=new AbortController()
  let scan:AbortController|undefined
  onDestroy(()=>{controller.abort();scan?.abort()})
  let queue=$state<Queue>(),profile=$state('quick'),profiles=$state<{id:string,label:string}[]>([])
  let rows=$state.raw<ProgressRow[]>([]),loading=$state(true),busy=$state(false),error=$state(''),loaded=$state('')
  let selected=$state<string[]>([]),filter=$state('pending'),contextFilter=$state('')
  let scopes=$state<string[]>([])
  let page=$state(1),value=$state(true)
  type BatchItem={id:string,title:string,review?:Awaited<ReturnType<typeof stageOrganized>>,status:'ready'|'saved'|'failed'|'unchanged',error?:string,checked:boolean}
  let batch=$state<BatchItem[]>([]),batchWorking=$state(false)
  const total=$derived(rows.reduce((sum,row)=>row.summary?addCompleteness(sum,row.summary.total):sum,emptyCompleteness()))
  const contexts=$derived.by(()=>{
    const counts=new Map<string,Completeness>(scopes.map(scope=>[scope,emptyCompleteness()]))
    for(const row of rows) for(const [key,count] of row.summary?.contexts??[]) counts.set(key,addCompleteness(counts.get(key)??emptyCompleteness(),count))
    return counts
  })
  const pending=$derived(rows.filter(r=>!!r.summary?.total.unanswered))
  const invalid=$derived(rows.filter(r=>!!r.error))
  const complete=$derived(rows.filter(r=>r.summary && r.summary.total.total>0 && !r.summary.total.unanswered))
  const na=$derived(rows.filter(r=>r.summary?.total.total===0))
  const byId=$derived(new Map(rows.map(row=>[row.id,row])))
  const visible=$derived((filter==='queue'?(queue?.ids??[]).map(id=>byId.get(id)??{id,title:'Scene #'+id,error:'Scene unavailable'}):
    filter==='pending'?pending:filter==='invalid'?invalid:filter==='complete'?complete:filter==='na'?na:rows)
    .filter(r=>!contextFilter||!!('summary' in r&&r.summary?.contexts.get(contextFilter)?.unanswered)))
  const current=$derived(queue?.ids[queue.cursor])
  const staged=$derived(batch.some(item=>item.status==='ready'||item.status==='failed'))
  $effect(()=>guard(staged||batchWorking))
  const profileLabel=$derived(profiles.find(p=>p.id===profile)?.label??profile)
  function label(id:string){return byId.get(id)?.title??'Scene #'+id}
  function contextLabel(key:string){return key.replaceAll('_',' ')}
  function link(filter:string,context=''){return '#queue?'+new URLSearchParams({filter,profile,...(context?{context}:{})})}
  let initialized=false
  async function load() {
    if(controller.signal.aborted) return
    scan?.abort()
    const active=new AbortController()
    scan=active
    const signal=active.signal
    loading=true;error='';loaded='';rows=[];scopes=[]
    try {
      const currentQueue=await queueState(signal)
      const config=await readRules(signal)
      signal.throwIfAborted()
      queue=currentQueue
      profiles=config.profiles
      const requested=new URLSearchParams(location.hash.split('?')[1]).get('profile')??currentQueue.profile
      profile=profiles.some(p=>p.id===requested)?requested:profiles[0]?.id??'quick'
      initialized=true
      const result=await progressRows(paths,profile,config,signal,(n,t)=>loaded=n+' / '+t+' scenes')
      signal.throwIfAborted()
      rows=result.rows
      scopes=result.scopes
    } catch(e){if(!signal.aborted) error=e instanceof Error?e.message:'Could not load progress'}
    finally {if(!signal.aborted) loading=false}
  }
  $effect(()=>{
    const params=new URLSearchParams(hash.split('?')[1])
    filter=params.get('filter')??'pending'
    contextFilter=params.get('context')??''
    page=1
    untrack(()=>{
      const requested=params.get('profile')??queue?.profile
      if(!initialized || (requested && requested!==profile && profiles.some(p=>p.id===requested))) void load()
    })
  })
  async function setQueue(ids:string[],cursor:number,nextProfile=profile){
    if(!queue) return false
    busy=true;error=''
    try {queue=await queueState(controller.signal,{...$state.snapshot(queue),revision:queue.revision+1,ids,cursor,profile:nextProfile});return true}
    catch(e){error=e instanceof Error?e.message:'Queue update failed';return false}
    finally{busy=false}
  }
  async function open(id:string,fromQueue=false) {
    if(staged){
      if(!window.confirm('Discard staged batch edits and open this scene?')) return
      batch=[]
      guard(false)
    }
    if(fromQueue && queue && !await setQueue([...queue.ids],queue.ids.indexOf(id),queue.profile)) return
    if(!staged) guard(false)
    history.pushState({smxDetail:id,smxSteps:1,smxGuided:true,profile:fromQueue?queue?.profile:profile},'',location.hash)
    // Keep a single result history entry so Return to results leads to the queue.
    navigateEditor(id,fromQueue?queue!.profile:profile,'guided',true)
  }
  async function createQueue(ids:string[]){
    if(queue?.ids.length && !window.confirm('Replace the saved queue with the selected scenes?')) return
    if(await setQueue(ids,0)){selected=[];location.hash=link('queue')}
  }
  async function stage(ids:string[]) {
    busy=true;batchWorking=true;error=''
    try{
      for(const id of ids){
        if(controller.signal.aborted) break
        const index=batch.findIndex(i=>i.id===id)
        if(index>=0 && batch[index].status==='saved') continue
        let item:BatchItem
        try{
          const review=await stageOrganized(id,value,controller.signal)
          item={id,title:label(id),review,status:review.before===review.after?'unchanged':'ready',checked:review.before!==review.after}
        }catch(e){item={id,title:label(id),status:'failed',error:e instanceof Error?e.message:'Cannot stage',checked:false}}
        if(index<0) batch.push(item)
        else batch[index]=item
      }
    }finally{busy=false;batchWorking=false}
  }
  async function commit(){
    busy=true;batchWorking=true;error=''
    try{
      for(const item of batch){
        if(controller.signal.aborted) break
        if(!item.checked||item.status!=='ready'||!item.review) continue
        try{await item.review.save();item.status='saved';item.checked=false}
        catch(e){item.status='failed';item.error=e instanceof Error?e.message:'Save failed';item.checked=false}
      }
    }finally{busy=false;batchWorking=false}
    await load()
  }
</script>

<section class="workspace">
  <header><h1 tabindex="-1">{dashboard?'Dashboard':'Tagging queue'}</h1>
    <div class="controls">
      <label>Profile <select aria-label="Profile" bind:value={profile} disabled={loading||busy} onchange={()=>{selected=[];page=1;location.hash=dashboard?'#dashboard?'+new URLSearchParams({profile}):link(filter,contextFilter);void load()}}>
        {#each profiles as p}<option value={p.id}>{p.label}</option>{/each}
      </select></label>
      <button disabled={busy||loading} onclick={load}>Refresh</button>
      {#if dashboard}<a href={link('pending')}>Open queue</a>{:else}<a href="#dashboard">Dashboard</a>{/if}
    </div>
  </header>
  {#if batchWorking}<Notice kind="loading" message="Processing selected scenes…"/>{/if}
  {#if error}<Notice kind="error" message={error} retry={load}/>{/if}
  {#if loading}<Notice kind="loading" message={'Calculating progress… '+loaded}/>
  {:else if !error || rows.length}
    {#if dashboard}
      {#each dashboardSections as section (section.kind)}
        <section class="section">
          <h2>{section.title}</h2>
          {#if section.kind==='progress'}
            <div class="metrics">
              <div class="measure"><span>Required questions reviewed</span><strong>{percent(total)}</strong>{#if total.total}<progress aria-label="Library completeness" value={total.reviewed} max={total.total}></progress>{/if}<small>{total.reviewed} / {total.total} · {profileLabel}</small><small>{total.unknown} reviewed unknown · {total.notApplicable} marked N/A</small></div>
              <a class="measure" href={link('pending')}><span>Scenes needing review</span><strong>{pending.length}</strong><small>{total.unanswered} unanswered questions</small></a>
              <a class="measure" href={link('complete')}><span>Reviewed scenes</span><strong>{complete.length}</strong><small>All applicable required questions reviewed</small></a>
              <a class="measure" href={link('na')}><span>No applicable questions</span><strong>{na.length}</strong><small>N/A completeness</small></a>
              <a class="measure" href={link('invalid')}><span>Unavailable evidence</span><strong>{invalid.length}</strong><small>{rows.length} total scenes</small></a>
            </div>
          {:else if section.kind==='resume'}
            {@render resume()}
          {:else if section.kind==='contexts'}
            <div class="contexts">
              {#each [...contexts] as [key,count]}
                <a class="context" href={link('pending',key)}><span>{contextLabel(key)}</span>{#if count.total}<progress aria-label={contextLabel(key)+' completeness'} value={count.reviewed} max={count.total}></progress>{/if}<b>{percent(count)}</b><small>{count.reviewed}/{count.total} reviewed · {count.unknown} unknown · {count.unanswered} unanswered</small></a>
              {:else}<p>No applicable contexts.</p>{/each}
            </div>
          {:else if section.kind==='pending'}
            <MediaGrid size={270}>
              {#each pending.slice(0,section.limit) as row}
                <Card variant="scene" title={row.title} meta={percent(row.summary!.total)+' reviewed · '+row.summary!.total.unanswered+' unanswered'} open={()=>open(row.id)}>
                  {#snippet art()}<img alt="" use:poster={{id:row.id,raw:row.screenshot}}/>{/snippet}
                </Card>
              {:else}<Notice kind="empty" message="No scenes needing review for this profile."/>{/each}
            </MediaGrid>
            <a href={link('pending')}>View all pending scenes</a>
          {/if}
        </section>
      {/each}
    {:else}
      <section class="section">{@render resume()}</section>
      <section class="section">
        <div class="controls">
          <label>Show <select aria-label="Show" bind:value={filter} onchange={()=>{page=1;contextFilter='';selected=[];location.hash=link(filter)}} disabled={busy}>
            <option value="pending">Needs review ({pending.length})</option><option value="queue">Saved queue ({queue?.ids.length??0})</option><option value="all">All scenes ({rows.length})</option><option value="complete">Reviewed ({complete.length})</option><option value="na">N/A ({na.length})</option><option value="invalid">Unavailable ({invalid.length})</option>
          </select></label>
          {#if contextFilter}<button onclick={()=>{contextFilter='';page=1;location.hash=link(filter)}}>Clear {contextLabel(contextFilter)} filter</button>{/if}
          <button disabled={busy||!visible.length} onclick={()=>selected=visible.map(r=>r.id)}>Select all {visible.length}</button>
          <button disabled={busy||!selected.length} onclick={()=>selected=[]}>Clear selection</button>
          <button data-primary disabled={busy||!selected.length||selected.length>20000} onclick={()=>createQueue(selected)}>Save queue ({selected.length})</button>
        </div>
        <div class="list">
          {#each visible.slice((page-1)*20,page*20) as row (row.id)}
            <article data-scene={row.id}>
              <label class="selection"><input aria-label={'Select '+row.title} type="checkbox" checked={selected.includes(row.id)} disabled={busy} onchange={e=>selected=e.currentTarget.checked?[...selected,row.id]:selected.filter(id=>id!==row.id)}/></label>
              <img alt="" use:poster={{id:row.id,raw:'screenshot' in row?row.screenshot:undefined}}/>
              <div class="rowtext"><strong>{row.title}</strong>
                {#if row.summary}<small>{percent(row.summary.total)} reviewed · {row.summary.total.unknown} unknown · {row.summary.total.unanswered} unanswered</small>
                  {#if row.summary.pending.length}<details><summary>Incomplete contexts ({row.summary.pending.length})</summary><ul>{#each row.summary.pending as step}<li>{step.label} · {step.prompt}</li>{/each}</ul></details>{/if}
                {:else}<small>{row.error}</small>{/if}
              </div>
              <button disabled={busy} onclick={()=>open(row.id,filter==='queue')}>{row.id===current?'Resume':'Open'}</button>
            </article>
          {:else}<Notice kind="empty" message="No scenes match this view."/>{/each}
        </div>
        <div class="controls"><button disabled={page<=1} onclick={()=>page--}>Previous page</button><span>Page {page} / {Math.max(1,Math.ceil(visible.length/20))}</span><button disabled={page*20>=visible.length} onclick={()=>page++}>Next page</button></div>
      </section>
      <section class="section">
        <h2>Batch edits</h2>
        <div class="controls">
          <label>Organized <select aria-label="Organized" bind:value={value} disabled={busy||batch.length>0}><option value={true}>Yes</option><option value={false}>No</option></select></label>
          <button disabled={busy||!selected.length||batch.length>0} onclick={()=>stage(selected)}>Stage selected ({selected.length})</button>
          {#if batch.length}<button disabled={busy} onclick={()=>batch=[]}>Clear batch</button>{/if}
        </div>
        {#each batch as item (item.id)}
          <div class="batch"><strong>{item.title}</strong>
            {#if item.status==='ready'&&item.review}
              <label><input type="checkbox" bind:checked={item.checked} disabled={busy||item.review.before===item.review.after}/> Commit this scene</label>
              <Review changes={[{label:'Organized',before:String(item.review.before),after:String(item.review.after)}]}/>
            {:else if item.status==='saved'}<Notice kind="success" message="Saved and verified"/>
            {:else if item.status==='unchanged'}<Notice kind="success" message="Already matches the selected value"/>
            {:else}<Notice kind="conflict" message={item.error??'Unresolved'}/><button disabled={busy} onclick={()=>stage([item.id])}>Re-stage this scene</button>{/if}
          </div>
        {/each}
        {#if batch.length}<button data-primary disabled={busy||!batch.some(i=>i.status==='ready'&&i.checked)} onclick={commit}>Commit selected scenes</button>{/if}
      </section>
    {/if}
  {/if}
</section>

{#snippet resume()}
  {#if queue?.ids.length}
    <div class="controls"><strong>{current?label(current):'End of queue'}</strong><span>{Math.min(queue.cursor+1,queue.ids.length)} / {queue.ids.length} · {profiles.find(p=>p.id===queue?.profile)?.label??queue.profile}</span>
      <button disabled={busy||queue.cursor===0} onclick={()=>setQueue([...queue!.ids],queue!.cursor-1,queue!.profile)}>Previous scene</button>
      <button data-primary disabled={busy||!current} onclick={()=>open(current!,true)}>Resume tagging</button>
      <button disabled={busy||!current} onclick={()=>setQueue([...queue!.ids],queue!.cursor+1,queue!.profile)}>Skip / next scene</button>
      <a href={link('queue')}>View saved queue</a>
    </div>
  {:else}
    <div class="controls"><span>No saved queue.</span><button data-primary disabled={busy||!pending.length} onclick={()=>createQueue(pending.map(r=>r.id))}>Start pending queue ({pending.length})</button></div>
  {/if}
{/snippet}

<style>
  .workspace {padding:var(--margin);display:grid;gap:16px;min-width:0}
  header,.controls {display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  header {justify-content:space-between}
  a {color:var(--accent)}
  .section {display:grid;gap:12px;border-top:1px solid var(--line);padding-top:16px;min-width:0}
  .metrics {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}
  .measure {display:flex;flex-direction:column;gap:8px;padding:12px;background:var(--panel);border:1px solid var(--line);color:var(--ink);text-decoration:none}
  .measure strong {font-size:30px;font-weight:600;line-height:1.2}
  a.measure:hover {border-color:var(--accent)}
  small {color:var(--sub);display:block;overflow-wrap:anywhere}
  progress {width:100%;height:8px;accent-color:var(--accent)}
  .contexts {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px}
  .context {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;background:var(--panel);padding:12px;color:var(--ink);text-decoration:none}
  .context span,.context small {grid-column:1/-1}
  .context span {text-transform:capitalize}
  .rowtext strong {overflow-wrap:anywhere}
  .list {display:grid}
  article {display:grid;grid-template-columns:auto 112px minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}
  .selection {display:grid;place-items:center;min-width:24px;min-height:32px;cursor:pointer}
  article img {width:100%;aspect-ratio:16/9;object-fit:contain;background:var(--panel)}
  .batch {display:grid;gap:8px;padding:12px;background:var(--panel);border:1px solid var(--line)}
  .batch button {justify-self:start}
  @media(max-width:600px){article {grid-template-columns:auto 72px minmax(0,1fr)}article button {grid-column:3;justify-self:start}}
</style>
