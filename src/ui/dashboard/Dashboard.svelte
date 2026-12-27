<script lang="ts">
  import {onDestroy,tick} from 'svelte'
  import {paths} from '../taxonomy/catalog'
  import {queueState,progressRows,type Queue,type ProgressRow,type ProgressIdentification} from '../../adapters/stash/queue'
  import {readRules} from '../../adapters/stash/rules'
  import type {RuleConfig} from '../../core/rules/config'
  import {addCompleteness,emptyCompleteness,percent,contextLabel,contextRank,type Completeness} from '../../core/completeness'
  import {queueCurrent,queueEnded} from '../../core/queue'
  import {preferredProfile} from '../../core/preferences'
  import {usePreferences} from '../preferences'
  import {dashboardSectionsFor} from './config'
  import {draftSummaries} from '../../adapters/stash/draft'
  import {sceneReader,title as sceneTitle} from '../../adapters/stash/scenes'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import Notice from '../shared/Notice.svelte'
  import Card from '../shared/Card.svelte'
  import {poster} from '../scenes/poster'

  let {hash}:{hash:string}=$props()
  const prefs=usePreferences()
  const controller=new AbortController()
  let baseAbort:AbortController|undefined
  let scanController:AbortController|undefined
  let detailController:AbortController|undefined
  let draftController:AbortController|undefined
  onDestroy(()=>{controller.abort();baseAbort?.abort();scanController?.abort();detailController?.abort();draftController?.abort()})

  let queue=$state<Queue>(),queueError=$state('')
  let config=$state<RuleConfig>(),configError=$state(''),profiles=$state<{id:string,label:string}[]>([])
  let rows=$state.raw<ProgressRow[]>([]),scanLoading=$state(false),scanError=$state(''),scanDone=$state(false),loaded=$state('')
  let identification=$state<ProgressIdentification>()
  let baseLoading=$state(true),baseReady=$state(false)
  let profile=$state('quick')
  let resumeDetail=$state<SceneDetail|null>()
  let drafts=$state<{scene:string,title:string,profile:string,valid:boolean}[]>([]),draftsLoading=$state(false)
  let lastHash=window.location.hash

  const total=$derived(rows.reduce((sum,row)=>row.summary?addCompleteness(sum,row.summary.total):sum,emptyCompleteness()))
  const pending=$derived(rows.filter(row=>!!row.summary?.total.unanswered))
  const complete=$derived(rows.filter(row=>row.summary && row.summary.total.total>0 && !row.summary.total.unanswered))
  const na=$derived(rows.filter(row=>row.summary?.total.total===0))
  const invalid=$derived(rows.filter(row=>!!row.error))
  const byId=$derived(new Map(rows.map(row=>[row.id,row])))
  const contexts=$derived.by(()=>{
    const counts=new Map<string,Completeness>()
    for(const row of rows) if(row.summary) for(const [key,value] of row.summary.contexts)
      counts.set(key,addCompleteness(counts.get(key)??emptyCompleteness(),value))
    return [...counts.entries()].sort((a,b)=>contextRank(a[0])-contextRank(b[0])||a[0].localeCompare(b[0]))
  })
  const sections=$derived(dashboardSectionsFor(prefs.preferences.values.dashboard))
  const columns=$derived.by(()=>sections.length>3
    ? [sections.slice(0,3),sections.slice(3)]
    : sections.length?[sections]:[])
  const queueProfileValid=$derived(!!queue&&profiles.some(entry=>entry.id===queue?.profile))
  const currentId=$derived(queue&&queue.ids.length&&!queueEnded(queue)?queueCurrent(queue):undefined)
  const currentRow=$derived(currentId?byId.get(currentId):undefined)
  const resumeEnabled=$derived(!!currentId&&queueProfileValid&&!(scanDone&&!currentRow))
  const resumeTitle=$derived(currentId?(currentRow?.title??(resumeDetail?sceneTitle(resumeDetail):'Scene #'+currentId)):'')
  const resumeScreenshot=$derived(currentRow?.screenshot??resumeDetail?.paths.screenshot)
  const resumeStatus=$derived.by(()=>{
    if(!currentId||!queue)return ''
    if(!queueProfileValid)return baseLoading?'Reading queue profile…':'Saved queue profile unavailable'
    if(scanError&&!currentRow)return 'Progress unavailable'
    if(scanLoading&&!currentRow)return 'Evaluating current scene… '+loaded
    if(scanDone&&!currentRow)return 'Scene unavailable'
    if(currentRow?.error)return 'Unavailable evidence: '+currentRow.error
    if(currentRow?.queueError&&queue.profile!==profile)return 'Unavailable: '+currentRow.queueError
    const counts=currentRow?.queueSummary??(queue.profile===profile?currentRow?.summary:undefined)
    if(!counts)return scanDone?'Progress unavailable':'Evaluating current scene…'
    return counts.total.total
      ? `${counts.total.reviewed} / ${counts.total.total} reviewed · ${percent(counts.total)} · ${counts.total.unanswered} unanswered`
      : 'N/A · No applicable questions'
  })

  function message(error:unknown,fallback:string){
    return error instanceof Error&&error.message?error.message:fallback
  }
  function profileLabel(id:string){
    return profiles.find(item=>item.id===id)?.label??id
  }
  function queueLink(filter:string,profileId=profile,context=''){
    const params=new URLSearchParams({filter,profile:profileId})
    if(context)params.set('context',context)
    return '#queue?'+params
  }
  function routeProfile(hashValue:string){
    const query=new URLSearchParams(hashValue.split('?')[1]??'').get('profile')
    if(query)return query
    return typeof history.state?.profile==='string'?history.state.profile:undefined
  }
  function navigate(next:string){
    if(location.hash===next)return
    history.pushState({...history.state},'',next)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  async function loadCurrentDetail(){
    detailController?.abort()
    resumeDetail=null
    const id=queue&&queue.ids.length&&!queueEnded(queue)?queueCurrent(queue):undefined
    if(!id)return
    const request=new AbortController()
    detailController=request
    try {
      const detail=await sceneReader(request.signal).detail(id)
      if(!request.signal.aborted&&detail&&queueCurrent(queue!)===id)resumeDetail=detail
    } catch { /* The progress scan reports availability. */ }
  }
  async function loadDraftSummaries(){
    draftController?.abort()
    const request=new AbortController()
    draftController=request
    draftsLoading=true
    const entries=draftSummaries()
    const values=await Promise.all(entries.map(async entry=>{
      let title='Scene #'+entry.scene
      try {
        const detail=await sceneReader(request.signal).detail(entry.scene)
        if(detail)title=sceneTitle(detail)
      } catch { /* The draft remains listed by stable scene ID. */ }
      return {scene:entry.scene,title,profile:'profile' in entry?(entry.profile??''):'',valid:entry.valid}
    }))
    if(request.signal.aborted)return
    drafts=values.sort((a,b)=>a.title.localeCompare(b.title,'en')||a.scene.localeCompare(b.scene,'en'))
    draftsLoading=false
  }
  async function scan(){
    scanController?.abort()
    const request=new AbortController()
    scanController=request
    rows=[];identification=undefined;scanError='';loaded='';scanDone=false
    if(!config||!profiles.some(entry=>entry.id===profile)){
      scanLoading=false;scanDone=true;scanError=configError||'Profile unavailable'
      return
    }
    scanLoading=true
    try {
      const result=await progressRows(paths,profile,config,request.signal,
        (loadedRows,totalRows)=>loaded=loadedRows+' / '+totalRows+' scenes',queue?.profile)
      if(request.signal.aborted)return
      rows=result.rows
      identification=result.identification
      scanDone=true
    } catch(error) {
      if(!request.signal.aborted)scanError=message(error,'Could not load progress')
    } finally {
      if(scanController===request)scanLoading=false
    }
  }
  async function loadBase(){
    baseAbort?.abort();scanController?.abort()
    const request=new AbortController()
    baseAbort=request
    baseLoading=true;queueError='';configError=''
    const requested=routeProfile(location.hash)
    const [queueResult,rulesResult]=await Promise.allSettled([
      queueState(request.signal),
      readRules(request.signal)
    ])
    if(request.signal.aborted||controller.signal.aborted)return
    if(queueResult.status==='fulfilled')queue=queueResult.value
    else queueError=message(queueResult.reason,'Could not read the saved queue')
    if(rulesResult.status==='fulfilled'){
      config=rulesResult.value;profiles=config.profiles
      const valid=(id:string|undefined)=>!!id&&profiles.some(entry=>entry.id===id)
      profile=valid(requested)?requested! : preferredProfile(prefs.preferences.values.tagging.profile,profiles)
    } else configError=message(rulesResult.reason,'Could not read profiles')
    baseLoading=false;baseReady=true
    await Promise.all([loadCurrentDetail(),loadDraftSummaries()])
    if(!request.signal.aborted)await scan()
  }
  async function selectProfile(next:string){
    if(next===profile||!profiles.some(entry=>entry.id===next))return
    profile=next
    const target='#dashboard?'+new URLSearchParams({profile:next})
    lastHash=target
    if(location.hash!==target){
      history.pushState({...history.state,profile:next},'',target)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
    await scan()
  }
  function refresh(){
    void loadBase()
  }
  function neutralTarget(id:string){
    const mode=prefs.preferences.values.tagging.mode
    return {mode,target:mode==='guided'?'#guided-tagger/'+id:'#scenes/'+id+'/edit'}
  }
  function openScene(id:string){
    const {mode,target}=neutralTarget(id)
    history.pushState({smxDetail:id,smxSteps:1,smxGuided:mode==='guided',smxQueueMode:mode,profile},'',target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function resumeQueue(){
    if(!queue)return
    const id=queueCurrent(queue)
    if(!id)return
    const {mode,target}=neutralTarget(id)
    const origin={scene:id,profile:queue.profile,cursor:queue.cursor,revision:queue.revision}
    history.pushState({smxDetail:id,smxSteps:1,smxGuided:mode==='guided',smxQueueMode:mode,profile:queue.profile,smxQueue:origin},'',target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function openDraft(entry:{scene:string,profile:string}){
    history.pushState({smxDetail:entry.scene,smxSteps:1,smxGuided:true,profile:entry.profile||profile},'','#guided-tagger/'+entry.scene)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function profileFromHash(){
    const requested=new URLSearchParams(hash.split('?')[1]??'').get('profile')
    return requested&&profiles.some(entry=>entry.id===requested)?requested:undefined
  }
  $effect(()=>{
    const current=hash
    if(current===lastHash)return
    lastHash=current
    const requested=profileFromHash()
    if(requested&&requested!==profile){
      profile=requested
      void tick().then(()=>scan())
    }
  })
  $effect(()=>{void loadBase()})
</script>

<section class="workspace">
  <header>
    <h1 tabindex="-1">Dashboard</h1>
    <div class="controls">
      <label>Profile
        <select aria-label="Profile" value={profile} disabled={baseLoading||!profiles.length}
          onchange={event=>void selectProfile(event.currentTarget.value)}>
          {#each profiles as entry}<option value={entry.id}>{entry.label}</option>{/each}
        </select>
      </label>
      <button disabled={baseLoading} onclick={refresh}>Refresh</button>
      <a href={queueLink('pending',profile)}>Open queue</a>
    </div>
  </header>
  {#if baseLoading&&!baseReady}<Notice kind="loading" message="Reading the saved queue and profiles…"/>{/if}
  {#if queueError}<Notice kind="error" message={'Saved queue unavailable: '+queueError} retry={refresh}/>{/if}
  {#if configError}<Notice kind="error" message={'Profiles unavailable: '+configError} retry={refresh}/>{/if}
  {#if !sections.length}
    <div class="empty-dashboard">
      <Notice kind="empty" message="All dashboard sections are hidden in saved preferences."/>
      <a href="#settings">Open Settings to show dashboard sections</a>
    </div>
  {/if}
  <div class="columns" class:single={columns.length<=1} hidden={!sections.length}>
    {#each columns as column,columnIndex}
      <div class="column" data-column={columnIndex}>
        {#each column as section (section.kind)}
          <section class="section" data-section={section.kind} aria-labelledby={'dashboard-'+section.kind}>
            <h2 id={'dashboard-'+section.kind}>{section.title}</h2>
            {#if section.kind==='resume'}
              {#if !queue}
                {#if baseLoading||!baseReady}<Notice kind="loading" message="Reading saved queue…"/>
                {:else}<Notice kind="partial" message="Saved queue unavailable."/><a href="#queue">Open Tagging queue</a>{/if}
              {:else if !queue.ids.length}
                {#if draftsLoading}<Notice kind="loading" message="Reading drafts in this tab…"/>
                {:else if drafts.length}
                  <div class="draft-list">
                    <p>No saved queue. Continue a draft from this tab:</p>
                    {#each drafts as entry (entry.scene)}
                      <button onclick={()=>openDraft(entry)}>Draft in this tab · {entry.title}</button>
                    {/each}
                  </div>
                {:else}<a class="primary-link" href={queueLink('pending',profile)}>Choose work</a>{/if}
              {:else if queueEnded(queue)}
                <div class="continue-card finished">
                  <div><strong>Queue finished</strong><small>{queue.ids.length} / {queue.ids.length} · {profileLabel(queue.profile)}</small></div>
                  <a class="button-link" href={queueLink('queue',profile)}>Open queue to restart</a>
                </div>
              {:else}
                <div class="continue-card">
                  <div class="continue-art">
                    <img alt="" use:poster={{id:currentId!,raw:resumeScreenshot}}/>
                  </div>
                  <div class="continue-copy">
                    <strong>{resumeTitle}</strong>
                    <small>Scene {queue.cursor+1} / {queue.ids.length} · {profileLabel(queue.profile)}</small>
                    <small class="status">{resumeStatus}</small>
                    {#if currentRow?.queueSummary&&queue.profile!==profile}
                      <small>Evaluated with saved queue profile · {profileLabel(profile)} selected for dashboard</small>
                    {/if}
                  </div>
                  <div class="continue-actions">
                    <button data-primary disabled={!resumeEnabled} onclick={resumeQueue}>Resume tagging</button>
                    <a href={queueLink('queue',profile)}>View active queue</a>
                  </div>
                </div>
              {/if}
            {:else if section.kind==='progress'}
              {#if scanError}<Notice kind="error" message={scanError} retry={()=>void scan()}/>
              {:else if scanLoading}<Notice kind="loading" message={'Calculating library review… '+loaded}/>
              {:else if scanDone}
                <div class="metrics">
                  <a class="measure" href={queueLink('all',profile)}>
                    <span>Questions reviewed</span>
                    <strong>{percent(total)}</strong>
                    {#if total.total}<progress aria-label="Library review coverage" value={total.reviewed} max={total.total}></progress>{/if}
                    <small>{total.reviewed} / {total.total} · {profileLabel(profile)}</small>
                    <small>{total.unknown} reviewed unknown · {total.notApplicable} marked N/A</small>
                  </a>
                  <a class="measure" href={queueLink('pending',profile)}>
                    <span>Scenes needing review</span>
                    <strong>{pending.length}</strong>
                    <small>{total.unanswered} unanswered questions</small>
                  </a>
                  <a class="measure" href={queueLink('complete',profile)}>
                    <span>Reviewed scenes</span>
                    <strong>{complete.length}</strong>
                    <small>All applicable required questions reviewed</small>
                  </a>
                  <a class="measure" href={queueLink('na',profile)}>
                    <span>No applicable questions</span>
                    <strong>{na.length}</strong>
                    <small>Zero applicable required questions · N/A</small>
                  </a>
                  <a class="measure" href={queueLink('invalid',profile)}>
                    <span>Unavailable evidence</span>
                    <strong>{invalid.length}</strong>
                    <small>{rows.length} total scenes</small>
                  </a>
                </div>
              {:else}<Notice kind="loading" message="Calculating library review…"/>
              {/if}
            {:else if section.kind==='contexts'}
              {#if scanError}<Notice kind="error" message={scanError} retry={()=>void scan()}/>
              {:else if scanLoading}<Notice kind="loading" message={'Calculating context coverage… '+loaded}/>
              {:else if contexts.length}
                <div class="contexts">
                  {#each contexts as [key,count] (key)}
                    <div class="context-row" data-context={key}>
                      <div class="context-head"><span>{contextLabel(key)}</span><b>{percent(count)}</b></div>
                      {#if count.total}<progress aria-label={contextLabel(key)+' review coverage'} value={count.reviewed} max={count.total}></progress>{/if}
                      <small>{count.reviewed}/{count.total} reviewed · {count.unknown} reviewed unknown · {count.notApplicable} marked N/A · {count.unanswered} unanswered</small>
                      {#if count.unanswered>0}
                        <a href={queueLink('pending',profile,key)} aria-label={'Review '+contextLabel(key)+' questions'}>Review</a>
                      {:else}<small>No pending questions in this context</small>{/if}
                    </div>
                  {/each}
                </div>
              {:else if scanDone}<Notice kind="empty" message="No applicable contexts for this profile."/>
              {:else}<Notice kind="loading" message="Calculating context coverage…"/>
              {/if}
            {:else if section.kind==='identification'}
              <div class="tasks">
                <a class="task" href="#unknown-characters">
                  <span>Unknown Characters</span>
                  <strong>{identification?identification.unknownCharacters:scanError?'Unavailable':scanDone?'Unavailable':'Loading…'}</strong>
                  {#if identification}
                    {#if identification.incompleteCharacters}
                      <small>Known count · incomplete evidence in {identification.incompleteCharacters} {identification.incompleteCharacters===1?'scene':'scenes'}</small>
                    {:else}<small>Local unknown occurrences</small>{/if}
                  {:else}<small>{scanError?'Linked gallery remains available':'Reading local occurrences…'}</small>{/if}
                </a>
                <a class="task" href="#unknown-songs">
                  <span>Unidentified Songs</span>
                  <strong>{identification?identification.unknownSongs:scanError?'Unavailable':scanDone?'Unavailable':'Loading…'}</strong>
                  {#if identification}
                    {#if identification.incompleteSongs}
                      <small>Known count · incomplete evidence in {identification.incompleteSongs} {identification.incompleteSongs===1?'scene':'scenes'}</small>
                    {:else}<small>Local unidentified usages</small>{/if}
                  {:else}<small>{scanError?'Linked gallery remains available':'Reading local usages…'}</small>{/if}
                </a>
              </div>
            {:else if section.kind==='pending'}
              {#if scanError}<Notice kind="error" message={scanError} retry={()=>void scan()}/>
              {:else if scanLoading}<Notice kind="loading" message={'Finding scenes needing review… '+loaded}/>
              {:else if !pending.length}<Notice kind="empty" message="No scenes needing review for this profile."/>
              {:else}
                <div class="pending-grid">
                  {#each pending.slice(0,section.limit) as row (row.id)}
                    <Card variant="scene" title={row.title}
                      meta={row.summary?row.summary.total.unanswered+' unanswered · '+percent(row.summary.total)+' reviewed':'Unavailable'}
                      open={()=>openScene(row.id)}>
                      {#snippet art()}<img alt="" use:poster={{id:row.id,raw:row.screenshot}}/>{/snippet}
                    </Card>
                  {/each}
                </div>
                <a href={queueLink('pending',profile)}>View all</a>
              {/if}
            {/if}
          </section>
        {/each}
      </div>
    {/each}
  </div>
</section>

<style>
  .workspace {padding:var(--margin);display:grid;gap:16px;min-width:0}
  .empty-dashboard {display:grid;gap:10px;justify-items:start;padding:16px 0;border-top:1px solid var(--line)}
  .empty-dashboard a {color:var(--accent)}
  header,.controls {display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  header {justify-content:space-between}
  a {color:var(--accent)}
  .columns {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;align-items:start;min-width:0}
  .columns.single {grid-template-columns:minmax(0,1fr)}
  .column {display:grid;gap:16px;min-width:0;align-content:start}
  .section {display:grid;gap:12px;min-width:0}
  .section+ .section {border-top:1px solid var(--line);padding-top:16px}
  h2 {font-size:16px;margin:0}
  .continue-card {display:grid;grid-template-columns:minmax(140px,220px) minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px;background:var(--panel);border:1px solid var(--line);min-width:0}
  .continue-card.finished {grid-template-columns:minmax(0,1fr) auto}
  .continue-art {aspect-ratio:16/9;background:var(--raised);overflow:hidden;min-width:0}
  .continue-art img {width:100%;height:100%;object-fit:contain;display:block}
  .continue-copy {display:grid;gap:3px;min-width:0}
  .continue-copy strong {font-size:16px;overflow-wrap:anywhere}
  .continue-copy small,.continue-card small {color:var(--sub);font-size:12px}
  .continue-copy .status {color:var(--ink)}
  .continue-actions {display:grid;gap:8px;justify-items:stretch;min-width:0}
  .continue-actions button,.continue-actions a,.primary-link,.button-link {text-align:center}
  .primary-link,.button-link {display:inline-flex;align-items:center;justify-content:center;min-height:var(--control);padding:4px 10px;border:1px solid var(--edge);border-radius:var(--radius);color:var(--ink);text-decoration:none;background:var(--panel)}
  .primary-link {border-color:var(--accent);color:var(--accent)}
  .draft-list {display:grid;gap:8px;justify-items:start}
  .draft-list p {margin:0;color:var(--sub);font-size:12px}
  .metrics {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px}
  .measure {display:flex;flex-direction:column;gap:6px;padding:10px;background:var(--panel);border:1px solid var(--line);color:var(--ink);text-decoration:none;min-width:0}
  .measure strong {font-size:26px;font-weight:600;line-height:1.15}
  a.measure:hover,a.task:hover,.context-row a:hover {border-color:var(--accent)}
  small {color:var(--sub);display:block;overflow-wrap:anywhere}
  progress {width:100%;height:8px;accent-color:var(--accent)}
  .contexts {display:grid;gap:12px}
  .context-row {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);min-width:0}
  .context-head {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;grid-column:1/-1;align-items:center;min-width:0}
  .context-head span {font-weight:600;overflow-wrap:anywhere}
  .context-row progress,.context-row small {grid-column:1/-1}
  .context-row a {grid-column:2;grid-row:1;border:1px solid var(--edge);padding:3px 8px;border-radius:var(--radius);text-decoration:none;background:var(--panel)}
  .tasks {display:grid;gap:10px}
  .task {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line);color:var(--ink);text-decoration:none;min-width:0}
  .task span {font-weight:600;overflow-wrap:anywhere}
  .task strong {font-size:22px;justify-self:end;font-variant-numeric:tabular-nums}
  .task small {grid-column:1/-1}
  .pending-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}
  @media(max-width:1050px){.columns{grid-template-columns:minmax(0,1fr)}}
  @media(max-width:600px){
    .continue-card {grid-template-columns:minmax(0,1fr)}
    .continue-art {max-width:260px}
    .continue-actions {grid-template-columns:1fr;justify-items:stretch}
  }
</style>
