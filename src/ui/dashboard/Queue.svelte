<script lang="ts">
  import {onDestroy,tick} from 'svelte'
  import {paths} from '../taxonomy/catalog'
  import {queueState,progressRows,stageOrganized,QueueWriteRetry,QueueWriteConflict,type Queue,type ProgressRow,type ProgressIdentification} from '../../adapters/stash/queue'
  import {readRules} from '../../adapters/stash/rules'
  import type {RuleConfig} from '../../core/rules/config'
  import {appendQueue,replaceQueue,moveQueue,removeQueue,reapplyQueueDraft,queueCurrent,queueEnded,queueChanged,queueLimit} from '../../core/queue'
  import {preferredProfile} from '../../core/preferences'
  import {usePreferences} from '../preferences'
  import {addCompleteness,emptyCompleteness,percent,contextLabel,contextOrder} from '../../core/completeness'
  import Notice from '../shared/Notice.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Review from '../shared/Review.svelte'
  import {poster} from '../scenes/poster'

  let {hash,guard}:{hash:string,guard:(value:boolean)=>void}=$props()
  const prefs=usePreferences()
  const controller=new AbortController()
  let baseAbort:AbortController|undefined,scanAbort:AbortController|undefined
  onDestroy(()=>{controller.abort();baseAbort?.abort();scanAbort?.abort();guard(false)})

  const validFilters=new Set(['pending','all','complete','na','invalid'])
  let initialized=false,lastHash=window.location.hash,baseStarted=false
  let urlProfile=$state<string|undefined>()

  let queue=$state<Queue>(),queueLoaded=$state(false),queueLoading=$state(true),queueError=$state('')
  let config=$state<RuleConfig>(),profiles=$state<{id:string,label:string}[]>([]),configLoaded=$state(false),configLoading=$state(true),configError=$state('')
  let rows=$state.raw<ProgressRow[]>([]),scanLoading=$state(false),scanError=$state(''),scanDone=$state(false),scanLoaded=$state(''),scannedQueueProfile=$state<string|undefined>()
  let identification=$state<ProgressIdentification>()
  let profile=$state('quick'),filter=$state('pending'),contextFilter=$state(''),page=$state(1)
  let queryNotice=$state(''),queueNotice=$state<{kind:'success'|'partial',message:string}|undefined>()
  let loadNotice=$state(typeof history.state?.smxNotice==='string'?history.state.smxNotice:'')

  let workSelected=$state<string[]>([])
  let queueAction=$state<{kind:'append'|'replace'|'start',ids:string[]}|undefined>()
  let queueActionFailure=$state<{message:string,retry:boolean}|undefined>()

  let draft=$state<Queue|undefined>(),draftBase=$state<Queue|undefined>()
  let editConflict=$state<{base:Queue,fresh:Queue,staged:Queue}|undefined>()
  let editFailure=$state<{message:string,retry:boolean}|undefined>()

  let controlFailure=$state<{message:string,retry:boolean,action?:'restart'|'open'|'skip',index?:number}|undefined>()

  let batchSelected=$state<string[]>([])
  let batch=$state<BatchItem[]>([])
  let value=$state(true),batchWorking=$state(false)
  let busy=$state(false)
  let activeHeading=$state<HTMLHeadingElement>()
  let queueConfirm:Confirm,restartConfirm:Confirm

  type BatchItem={id:string,title:string,review?:Awaited<ReturnType<typeof stageOrganized>>,status:'ready'|'saved'|'failed'|'unchanged',error?:string,checked:boolean}

  const byId=$derived(new Map(rows.map(row=>[row.id,row])))
  const profilesReady=$derived(configLoaded&&profiles.length>0)
  const queueProfileMissing=$derived(profilesReady&&!!queue&&!profiles.some(entry=>entry.id===queue?.profile))
  const pending=$derived(rows.filter(row=>!!row.summary?.total.unanswered))
  const complete=$derived(rows.filter(row=>row.summary&&row.summary.total.total>0&&!row.summary.total.unanswered))
  const na=$derived(rows.filter(row=>row.summary?.total.total===0))
  const invalid=$derived(rows.filter(row=>!!row.error))
  const filterCounts=$derived({pending:pending.length,all:rows.length,complete:complete.length,na:na.length,invalid:invalid.length})
  const filtered=$derived.by(()=>{
    const list=filter==='pending'?pending:filter==='complete'?complete:filter==='na'?na:filter==='invalid'?invalid:rows
    return contextFilter?list.filter(row=>!!row.summary?.contexts.get(contextFilter)?.unanswered):list
  })
  const pages=$derived(Math.max(1,Math.ceil(filtered.length/20)))
  const currentPage=$derived(Math.min(page,pages))
  const pageRows=$derived(filtered.slice((currentPage-1)*20,currentPage*20))
  const workSelectedUnique=$derived([...new Set(workSelected)])
  const appendAdditions=$derived.by(()=>{
    const existing=new Set(queue?.ids??[])
    return workSelectedUnique.filter(id=>!existing.has(id))
  })
  const appendCapacityOk=$derived(!!queue&&queue.ids.length+appendAdditions.length<=queueLimit)
  const replaceCapacityOk=$derived(workSelectedUnique.length<=queueLimit)
  const activeQueue=$derived(editConflict?queue:draft??queue)
  const draftDirty=$derived(!!draft&&!!draftBase&&queueChanged(draft,draftBase))
  const activeRows=$derived.by(()=>(activeQueue?.ids??[]).map((id,index)=>({id,index,row:byId.get(id),current:index===activeQueue!.cursor&&index<activeQueue!.ids.length,position:positionLabel(index,activeQueue!)})))
  const batchStaged=$derived(batch.some(item=>item.status==='ready'||item.status==='failed'))
  const validBatchSelected=$derived(batchSelected.filter(id=>!rowMissing(id)))
  const queueActionPreview=$derived.by(()=>{
    if(!queueAction||!queue)return undefined
    const ids=[...new Set(queueAction.ids)].slice(0,queueLimit)
    if(queueAction.kind==='append'){
      const existing=new Set(queue.ids)
      const additions=ids.filter(id=>!existing.has(id))
      const candidate={...queue,...appendQueue(queue,additions,profile)}
      const ended=queueEnded(queue)
      return {
        title:'Append to saved queue?', action:'Confirm append', ids:additions, count:additions.length,
        skipped:ids.length-additions.length, profileLabel:labelFor(queue.profile),
        profileNote:profile!==queue.profile?`Available profile ${labelFor(profile)} is not applied; the saved queue stays on ${labelFor(queue.profile)}.`:'',
        cursorNote:ended?`Cursor moves to the first appended scene (${queue.ids.length+1} / ${candidate.ids.length}).`:`Current scene and cursor stay at position ${queue.cursor+1} / ${queue.ids.length}.`
      }
    }
    const candidate={...queue,...replaceQueue(ids,profile)}
    return {
      title:queueAction.kind==='start'?'Start saved queue?':'Replace saved queue?',
      action:queueAction.kind==='start'?'Confirm start':'Confirm replace',
      ids, count:ids.length, skipped:0, profileLabel:labelFor(profile), profileNote:'',
      cursorNote:`Cursor resets to position 1 of ${candidate.ids.length} using ${labelFor(profile)}.`
    }
  })
  const conflictRemoved=$derived(editConflict?editConflict.base.ids.filter(id=>!editConflict!.staged.ids.includes(id)):[])
  const conflictOrder=$derived(editConflict?editConflict.staged.ids.map(id=>byId.get(id)?.title??('Scene #'+id)):[])

  $effect(()=>guard(batchStaged||batchWorking||draftDirty||!!editConflict))
  $effect(()=>{
    const current=hash
    if(initialized&&current===lastHash)return
    lastHash=current
    applyLocation(current)
    initialized=true
  })

  function dismissLoadNotice(){
    loadNotice=''
    if(typeof history.state?.smxNotice==='string'){
      const state={...history.state}
      delete state.smxNotice
      history.replaceState(state,'')
    }
  }
  function message(error:unknown,fallback:string){
    return error instanceof Error&&error.message?error.message:fallback
  }
  function labelFor(id:string){
    return profiles.find(entry=>entry.id===id)?.label??id
  }
  function rowTitle(id:string){
    return byId.get(id)?.title??('Scene #'+id)
  }
  function rowMissing(id:string){
    return scanDone&&!byId.has(id)
  }
  function addNotice(text:string){
    if(!text)return
    queryNotice=[queryNotice,text].filter(Boolean).join(' ')
  }
  function sameQueue(a:Queue,b:Queue){
    return a.revision===b.revision&&a.profile===b.profile&&a.cursor===b.cursor&&
      a.ids.length===b.ids.length&&a.ids.every((id,index)=>id===b.ids[index])
  }
  function queueLink(nextFilter:string,nextContext='',profileId=profile){
    const params=new URLSearchParams({filter:nextFilter,profile:profileId})
    if(nextContext)params.set('context',nextContext)
    return '#queue?'+params
  }
  function navigateQueue(nextFilter=filter,nextContext=contextFilter,nextProfile=profile){
    const target=queueLink(nextFilter,nextContext,nextProfile)
    if(location.hash===target)return
    history.pushState({...history.state},'',target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function chooseProfile(raw:string|undefined){
    if(raw&&profiles.some(entry=>entry.id===raw))return {id:raw,note:''}
    let note=''
    if(raw)note=`Profile “${raw}” is not available.`
    const id=preferredProfile(prefs.preferences.values.tagging.profile,profiles)
    return {id,note}
  }
  function applyLocation(value:string){
    const params=new URLSearchParams(value.split('?')[1]??'')
    const rawFilter=params.get('filter'),rawContext=params.get('context')
    let focus=false,notice='',nextFilter='pending'
    if(rawFilter==='queue')focus=true
    else if(rawFilter===null||validFilters.has(rawFilter))nextFilter=rawFilter??'pending'
    else notice=`Unknown queue filter “${rawFilter}”. Showing scenes needing review.`
    let nextContext=''
    if(rawContext){
      if((contextOrder as readonly string[]).includes(rawContext))nextContext=rawContext
      else notice=[notice,`Unknown context “${rawContext}”. Context filter cleared.`].filter(Boolean).join(' ')
    }
    filter=nextFilter;contextFilter=nextContext;page=1;queryNotice=notice;workSelected=[]
    urlProfile=params.get('profile')??undefined
    if(!baseStarted){
      baseStarted=true
      void refreshBase()
    } else if(configLoaded&&profiles.length){
      const choice=chooseProfile(urlProfile)
      if(choice.note)addNotice(choice.note)
      if(choice.id!==profile){
        profile=choice.id
        void scanProgress()
      }
    }
    if(focus)void tick().then(()=>focusActiveQueue())
  }
  function focusActiveQueue(){
    activeHeading?.scrollIntoView({block:'start'})
    activeHeading?.focus({preventScroll:true})
  }
  function applyFreshQueue(fresh:Queue){
    queueLoaded=true
    if(editConflict){
      queue=fresh
      editConflict={...editConflict,fresh}
      return
    }
    if(draft&&draftBase&&!sameQueue(draftBase,fresh)){
      queue=fresh
      editConflict={base:draftBase,fresh,staged:draft}
      return
    }
    queue=fresh
  }
  function queueNeedsProfileScan(){
    return profilesReady&&!!queue&&queue.profile!==profile&&queue.profile!==scannedQueueProfile
  }
  async function scanProgress(){
    scanAbort?.abort()
    const request=new AbortController()
    scanAbort=request
    rows=[];identification=undefined;scanError='';scanLoaded='';scanDone=false
    if(!config||!profiles.some(entry=>entry.id===profile)){
      scanLoading=false;scanError=configError||'Profile unavailable'
      return
    }
    scanLoading=true
    const configuration=config, selectedProfile=profile
    const extra=queue&&queue.profile!==selectedProfile?queue.profile:undefined
    try {
      const result=await progressRows(paths,selectedProfile,configuration,request.signal,
        (loadedRows,total)=>scanLoaded=loadedRows+' / '+total+' scenes',extra)
      if(request.signal.aborted)return
      rows=result.rows;identification=result.identification;scanDone=true;scannedQueueProfile=extra
    } catch(error) {
      if(!request.signal.aborted)scanError=message(error,'Could not load progress')
    } finally {
      if(scanAbort===request)scanLoading=false
    }
  }
  async function refreshBase(){
    baseAbort?.abort();scanAbort?.abort()
    const request=new AbortController()
    baseAbort=request
    queueLoading=true;configLoading=true;queueError='';configError=''
    const [queueResult,rulesResult]=await Promise.allSettled([
      queueState(request.signal),readRules(request.signal)
    ])
    if(request.signal.aborted||controller.signal.aborted)return
    if(queueResult.status==='fulfilled'){
      applyFreshQueue(queueResult.value)
      queueError=''
    } else queueError=message(queueResult.reason,'Could not read the saved queue')
    if(rulesResult.status==='fulfilled'){
      config=rulesResult.value;profiles=config.profiles;configLoaded=true;configError=''
    } else configError=message(rulesResult.reason,'Could not read profiles')
    queueLoading=false;configLoading=false
    if(profilesReady){
      const choice=chooseProfile(urlProfile)
      if(choice.note)addNotice(choice.note)
      profile=choice.id
    }
    if(configLoaded)await scanProgress()
  }
  async function freshQueueFromServer(){
    try {
      const fresh=await queueState(controller.signal)
      applyFreshQueue(fresh)
      queueError=''
      if(queueNeedsProfileScan())void scanProgress()
      return fresh
    } catch(error) {
      queueError=message(error,'Could not refresh the saved queue')
      return undefined
    }
  }
  function pruneBatchSelection(){
    if(!queue)return
    const ids=new Set(queue.ids)
    batchSelected=batchSelected.filter(id=>ids.has(id))
  }
  function toggleWork(id:string){
    if(workSelected.includes(id)){
      workSelected=workSelected.filter(value=>value!==id)
      return
    }
    if(workSelected.length>=queueLimit){
      queueNotice={kind:'partial',message:'A queue can hold at most 20,000 scenes. Selection stopped at the limit.'}
      return
    }
    workSelected=[...workSelected,id]
  }
  function addWork(id:string){
    if(workSelected.includes(id)||workSelected.length>=queueLimit||!queue)return
    workSelected=[...workSelected,id]
  }
  function selectRows(ids:string[]){
    if(!queue)return
    const next=[...workSelected]
    for(const id of ids){
      if(next.includes(id))continue
      if(next.length>=queueLimit){
        queueNotice={kind:'partial',message:'A queue can hold at most 20,000 scenes. Selection stopped at the limit.'}
        break
      }
      next.push(id)
    }
    workSelected=next
  }
  function openQueueAction(kind:'append'|'replace'|'start'){
    if(!queue||!workSelectedUnique.length)return
    if(kind==='append'&&(!appendAdditions.length||queueProfileMissing))return
    if(kind==='append'&&!appendCapacityOk)return
    if((kind==='replace'||kind==='start')&&!replaceCapacityOk)return
    queueAction={kind,ids:[...workSelectedUnique]}
    queueActionFailure=undefined
    queueConfirm.show()
  }
  async function confirmQueueAction(){
    const action=queueAction
    if(!action||!queue||!profilesReady||busy)return
    busy=true;queueActionFailure=undefined;queueNotice=undefined
    const ids=[...new Set(action.ids)].slice(0,queueLimit)
    const candidate:Queue=action.kind==='append'
      ? {...queue,...appendQueue(queue,ids,profile),revision:queue.revision+1}
      : {...queue,...replaceQueue(ids,profile),revision:queue.revision+1}
    try {
      const saved=await queueState(controller.signal,candidate)
      queue=saved;queueLoaded=true
      queueAction=undefined;workSelected=[]
      pruneBatchSelection()
      queueNotice={kind:'success',message:action.kind==='append'?'Queue appended and verified.':'Queue replaced and verified.'}
      if(queue.profile===profile)scannedQueueProfile=undefined
    } catch(error) {
      if(error instanceof QueueWriteConflict){
        queueAction=undefined
        queueActionFailure={message:error.message+' Review the refreshed queue and selection.',retry:false}
        await freshQueueFromServer()
      } else if(error instanceof QueueWriteRetry){
        queueActionFailure={message:error.message,retry:true}
      } else {
        queueAction=undefined
        queueActionFailure={message:message(error,'Queue update failed. Refresh and review.'),retry:false}
      }
    } finally {busy=false}
  }
  function makeDraft(){
    if(!queue)return undefined
    if(!draft){draft={...queue,ids:[...queue.ids]};draftBase={...queue,ids:[...queue.ids]}}
    return draft
  }
  function stageMove(index:number,delta:number){
    if(!queue||busy||queueProfileMissing||editConflict)return
    const current=makeDraft()
    if(!current)return
    const next=moveQueue(current,index,delta)
    draft={...queue,...next}
    if(draftBase&&!queueChanged(draft,draftBase)){draft=undefined;draftBase=undefined}
    editFailure=undefined;queueNotice=undefined
  }
  function stageRemove(index:number){
    if(!queue||busy||queueProfileMissing||editConflict)return
    const current=makeDraft()
    if(!current)return
    const next=removeQueue(current,index)
    draft={...queue,...next}
    if(draftBase&&!queueChanged(draft,draftBase)){draft=undefined;draftBase=undefined}
    editFailure=undefined;queueNotice=undefined
  }
  async function saveQueueDraft(){
    if(!queue||!draft||!draftBase||!draftDirty||busy||queueProfileMissing)return
    busy=true;editFailure=undefined;queueNotice=undefined
    const base=queue,staged=draft,original=draftBase
    const candidate:Queue={...staged,revision:base.revision+1}
    try {
      const saved=await queueState(controller.signal,candidate)
      queue=saved;draft=undefined;draftBase=undefined;editConflict=undefined
      pruneBatchSelection()
      queueNotice={kind:'success',message:'Queue order and removals saved and verified.'}
      if(queue.profile===profile)scannedQueueProfile=undefined
    } catch(error) {
      if(error instanceof QueueWriteConflict){
        const fresh=await freshQueueFromServer()
        if(fresh){
          queue=fresh
          editConflict={base:original,fresh,staged}
        } else editFailure={message:message(error,'Queue conflict'),retry:false}
      } else if(error instanceof QueueWriteRetry){
        editFailure={message:error.message,retry:true}
      } else editFailure={message:message(error,'Queue update failed. Refresh and review.'),retry:false}
    } finally {busy=false}
  }
  function reapplyConflict(){
    if(!editConflict||!draftBase||!draft||busy)return
    const merged=reapplyQueueDraft(editConflict.base,editConflict.fresh,editConflict.staged)
    queue=editConflict.fresh
    draft={...queue,...merged}
    draftBase={...queue,ids:[...queue.ids]}
    editConflict=undefined;editFailure=undefined
    if(!queueChanged(draft,draftBase)){draft=undefined;draftBase=undefined;queueNotice={kind:'partial',message:'Staged changes already match the refreshed queue.'}}
    else queueNotice={kind:'partial',message:'Staged order and removals reapplied to the refreshed queue. Review and save.'}
  }
  function discardDraft(){
    draft=undefined;draftBase=undefined;editConflict=undefined;editFailure=undefined
  }
  function prepareLeaveQueue(){
    if(busy||batchWorking)return false
    if(batchStaged){
      if(!window.confirm('Discard staged batch edits and open this scene?'))return false
      batch=[]
    }
    if(draftDirty||editConflict){
      if(!window.confirm('Discard staged queue order changes and open this scene?'))return false
      discardDraft()
    }
    guard(false)
    return true
  }
  function neutralMode(){return prefs.preferences.values.tagging.mode}
  function neutralHash(id:string,mode:'guided'|'free-form'){
    return mode==='guided'?'#guided-tagger/'+id:'#scenes/'+id+'/edit'
  }
  function enterQueueEditor(index:number,snapshot:Queue){
    const id=snapshot.ids[index]
    if(!id)return
    const mode=neutralMode()
    const origin={scene:id,profile:snapshot.profile,cursor:index,revision:snapshot.revision}
    guard(false)
    history.pushState({smxDetail:id,smxSteps:1,smxGuided:mode==='guided',smxQueueMode:mode,profile:snapshot.profile,smxQueue:origin},'',neutralHash(id,mode))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function resumeFromHeader(){
    if(!queue||!canResume||!prepareLeaveQueue())return
    enterQueueEditor(queue.cursor,queue)
  }
  async function openQueueIndex(index:number){
    if(!queue||busy||queueProfileMissing||!profilesReady||draftDirty||editConflict)return
    const id=queue.ids[index]
    if(!id||rowMissing(id))return
    if(!prepareLeaveQueue())return
    if(index===queue.cursor){
      enterQueueEditor(index,queue)
      return
    }
    busy=true;controlFailure=undefined;queueNotice=undefined
    const candidate:Queue={...queue,revision:queue.revision+1,cursor:index}
    try {
      const saved=await queueState(controller.signal,candidate)
      queue=saved
      enterQueueEditor(index,saved)
    } catch(error) {
      if(error instanceof QueueWriteConflict){
        controlFailure={message:error.message+' Review the refreshed queue before opening.',retry:false}
        await freshQueueFromServer()
      } else if(error instanceof QueueWriteRetry){
        controlFailure={message:error.message,retry:true,action:'open',index}
      } else controlFailure={message:message(error,'Queue cursor update failed. Refresh and review.'),retry:false}
    } finally {busy=false}
  }
  async function skipMissing(){
    if(!queue||busy||queueProfileMissing||draftDirty||editConflict)return
    const id=queueCurrent(queue)
    if(!id||!rowMissing(id))return
    busy=true;controlFailure=undefined;queueNotice=undefined
    const candidate:Queue={...queue,revision:queue.revision+1,cursor:Math.min(queue.ids.length,queue.cursor+1)}
    try {
      queue=await queueState(controller.signal,candidate)
      queueNotice={kind:'partial',message:'Unavailable scene skipped; queue cursor verified.'}
    } catch(error) {
      if(error instanceof QueueWriteConflict){
        controlFailure={message:error.message+' Review the refreshed queue.',retry:false}
        await freshQueueFromServer()
      } else if(error instanceof QueueWriteRetry){
        controlFailure={message:error.message,retry:true,action:'skip'}
      } else controlFailure={message:message(error,'Could not skip the unavailable scene.'),retry:false}
    } finally {busy=false}
  }
  function requestRestart(){
    if(!queue||!queue.ids.length||busy||queueProfileMissing||draftDirty||editConflict)return
    restartConfirm.show()
  }
  async function performRestart(){
    if(!queue||!queue.ids.length||busy||queueProfileMissing||draftDirty||editConflict)return
    busy=true;controlFailure=undefined;queueNotice=undefined
    const candidate:Queue={...queue,revision:queue.revision+1,cursor:0}
    try {
      queue=await queueState(controller.signal,candidate)
      queueNotice={kind:'success',message:'Queue restarted at position 1 with the same scenes and profile.'}
    } catch(error) {
      if(error instanceof QueueWriteConflict){
        controlFailure={message:error.message+' Review the refreshed queue.',retry:false}
        await freshQueueFromServer()
      } else if(error instanceof QueueWriteRetry){
        controlFailure={message:error.message,retry:true,action:'restart'}
      } else controlFailure={message:message(error,'Restart failed. Refresh and review.'),retry:false}
    } finally {busy=false}
  }
  function retryControl(){
    const failure=controlFailure
    if(!failure?.retry||busy)return
    if(failure.action==='restart')void performRestart()
    else if(failure.action==='open'&&failure.index!==undefined)void openQueueIndex(failure.index)
    else if(failure.action==='skip')void skipMissing()
  }
  function openAvailable(id:string){
    if(!prepareLeaveQueue())return
    guard(false)
    const mode=neutralMode()
    history.pushState({smxDetail:id,smxSteps:1,smxGuided:mode==='guided',smxQueueMode:mode,profile},'',neutralHash(id,mode))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function toggleBatch(id:string,checked:boolean){
    if(checked){if(!batchSelected.includes(id))batchSelected=[...batchSelected,id]}
    else batchSelected=batchSelected.filter(value=>value!==id)
  }
  async function stageBatch(ids:string[]){
    const targets=[...new Set(ids)].filter(id=>!rowMissing(id))
    if(!targets.length||busy)return
    busy=true;batchWorking=true;queueNotice=undefined
    try {
      for(const id of targets){
        if(controller.signal.aborted)break
        const existing=batch.find(item=>item.id===id)
        if(existing?.status==='saved')continue
        let item:BatchItem
        try {
          const review=await stageOrganized(id,value,controller.signal)
          item={id,title:rowTitle(id),review,status:review.before===review.after?'unchanged':'ready',checked:review.before!==review.after}
        } catch(error) {
          item={id,title:rowTitle(id),status:'failed',error:message(error,'Cannot stage'),checked:false}
        }
        const index=batch.findIndex(entry=>entry.id===id)
        batch=index<0?[...batch,item]:batch.map((entry,i)=>i===index?item:entry)
      }
    } finally {busy=false;batchWorking=false}
  }
  async function commitBatch(){
    if(busy)return
    busy=true;batchWorking=true;queueNotice=undefined
    try {
      let next=[...batch]
      for(let index=0;index<next.length;index++){
        const item=next[index]
        if(controller.signal.aborted)break
        if(!item.checked||item.status!=='ready'||!item.review)continue
        try {
          await item.review.save()
          next[index]={...item,status:'saved',checked:false}
          batch=[...next]
        } catch(error) {
          next[index]={...item,status:'failed',error:message(error,'Save failed'),checked:false}
          batch=[...next]
        }
      }
    } finally {busy=false;batchWorking=false}
  }
  function rowStatus(row:ProgressRow){
    if(row.error)return 'Unavailable evidence'
    const counts=row.summary
    if(!counts)return 'Review progress unavailable'
    if(counts.total.total===0)return 'No applicable questions · N/A'
    const label=counts.total.unanswered>0?'Review needed':'Reviewed'
    return `${label} · ${counts.total.reviewed}/${counts.total.total} reviewed · ${percent(counts.total)} · ${counts.total.unanswered} unanswered`
  }
  function rowSecondary(row:ProgressRow){
    const total=row.summary?.total
    if(!total||(!total.unknown&&!total.notApplicable))return ''
    return `${total.unknown} reviewed unknown · ${total.notApplicable} marked N/A`
  }
  function queueProgress(row?:ProgressRow){
    if(!row||!queue)return undefined
    return queue.profile===profile?row.summary:row.queueSummary
  }
  function positionLabel(index:number,snapshot:Queue){
    if(index<snapshot.cursor||queueEnded(snapshot))return 'Before current position'
    if(index===snapshot.cursor)return 'Current'
    return 'Queued'
  }
  function activeProgressText(row?:ProgressRow){
    if(!row){
      if(scanLoading)return 'Loading review progress…'
      return scanError?'Review progress unavailable':'Scene unavailable'
    }
    if(queueProfileMissing)return 'Queue profile unavailable'
    if(row.error)return 'Unavailable evidence · '+row.error
    if(row.queueError&&queue?.profile!==profile)return 'Unavailable · '+row.queueError
    const counts=queueProgress(row)
    if(!counts)return scanLoading?'Loading review progress…':scanError?'Review progress unavailable':'Review progress unavailable'
    if(counts.total.total===0)return 'No applicable questions · N/A'
    return `${counts.total.reviewed}/${counts.total.total} reviewed · ${percent(counts.total)} · ${counts.total.unanswered} unanswered`
  }
  const canResume=$derived(profilesReady&&!!queue&&queue.ids.length>0&&!queueEnded(queue)&&
    !queueProfileMissing&&!draftDirty&&!editConflict&&!(scanDone&&!byId.has(queueCurrent(queue)!)))
</script>

<section class="workspace smx-page">
  <header class="smx-page-head">
    <h1 tabindex="-1" class="smx-page-title">Tagging queue</h1>
    <div class="controls smx-actions">
      <button type="button" data-primary disabled={!canResume||busy} onclick={resumeFromHeader}>Resume tagging</button>
      <a class="smx-action-link" href={'#dashboard?'+new URLSearchParams({profile})}>Dashboard</a>
      <button type="button" disabled={queueLoading||configLoading||busy} onclick={()=>void refreshBase()}>Refresh</button>
    </div>
  </header>
  <button type="button" class="jump" onclick={focusActiveQueue}>Jump to Active queue</button>
  {#if queueLoading&&!queueLoaded}<Notice kind="loading" message="Reading the saved queue…"/>{/if}
  {#if queueError}<Notice kind="error" message={'Saved queue unavailable: '+queueError} retry={()=>void refreshBase()}/>{/if}
  {#if configLoading&&!configLoaded}<Notice kind="loading" message="Reading profiles…"/>{/if}
  {#if configError}<Notice kind="error" message={'Profiles unavailable: '+configError} retry={()=>void refreshBase()}/>{/if}
  {#if loadNotice}<Notice kind="partial" message={loadNotice} dismiss={dismissLoadNotice}/>{/if}
  {#if queueNotice}<Notice kind={queueNotice.kind} message={queueNotice.message} dismiss={()=>queueNotice=undefined}/>{/if}

  <div class="queue-grid">
    <section class="region smx-section available" aria-labelledby="available-work-heading">
      <div class="region-head">
        <h2 id="available-work-heading" class="smx-section-title">Available work</h2>
        <div class="controls">
          <label>Available profile
            <select aria-label="Profile" value={profile} disabled={!profilesReady||busy}
              onchange={event=>navigateQueue(filter,contextFilter,event.currentTarget.value)}>
              {#each profiles as entry}<option value={entry.id}>{entry.label}</option>{/each}
            </select>
          </label>
          <label>Show
            <select aria-label="Show" value={filter} disabled={!configLoaded||busy}
              onchange={event=>navigateQueue(event.currentTarget.value,'',profile)}>
              <option value="pending">Needs review ({filterCounts.pending})</option>
              <option value="all">All scenes ({filterCounts.all})</option>
              <option value="complete">Reviewed ({filterCounts.complete})</option>
              <option value="na">N/A ({filterCounts.na})</option>
              <option value="invalid">Unavailable ({filterCounts.invalid})</option>
            </select>
          </label>
        </div>
      </div>
      {#if queryNotice}<Notice kind="partial" message={queryNotice} dismiss={()=>queryNotice=''}/>{/if}
      {#if scanError}
        <Notice kind="error" message={'Progress unavailable: '+scanError} retry={()=>void scanProgress()}/>
      {:else if scanLoading}
        <Notice kind="loading" message={'Calculating review progress… '+scanLoaded}/>
      {:else if scanDone}
        <div class="filter-note">
          <span>{filtered.length} matching {filtered.length===1?'scene':'scenes'} · {labelFor(profile)}</span>
          {#if contextFilter}
            <span>Unanswered {contextLabel(contextFilter)} questions only.</span>
            <button disabled={busy} onclick={()=>navigateQueue(filter,'',profile)}>Clear {contextLabel(contextFilter)} filter</button>
          {/if}
        </div>
        <div class="controls selection-controls">
          <button disabled={busy||!pageRows.length||!queue||draftDirty||!!editConflict} onclick={()=>selectRows(pageRows.map(row=>row.id))}>Select page ({pageRows.length})</button>
          <button disabled={busy||!filtered.length||!queue||draftDirty||!!editConflict} onclick={()=>selectRows(filtered.map(row=>row.id))}>Select all matching ({filtered.length})</button>
          <button disabled={busy||!workSelected.length} onclick={()=>workSelected=[]}>Clear selection ({workSelected.length})</button>
        </div>
        {#if (draftDirty||editConflict)&&workSelected.length}
          <Notice kind="partial" message="Save or discard staged Active queue changes before appending or replacing."/>
        {/if}
        {#if workSelectedUnique.length}
          <div class="selection-tray smx-panel" aria-label="Local queue selection">
            <strong>{workSelectedUnique.length} selected for queue</strong>
            <span>{workSelectedUnique.slice(0,4).map(rowTitle).join(', ')}{workSelectedUnique.length>4?` +${workSelectedUnique.length-4} more`:''}</span>
            {#if queue?.ids.length}
              <button disabled={busy||!profilesReady||!!draftDirty||!!editConflict||!appendAdditions.length||!appendCapacityOk||queueProfileMissing} onclick={()=>openQueueAction('append')}>Append selected</button>
              <button disabled={busy||!profilesReady||!!draftDirty||!!editConflict||!replaceCapacityOk} onclick={()=>openQueueAction('replace')}>Replace queue</button>
              <small class="smx-meta">{appendAdditions.length} new · existing {labelFor(queue.profile)} queue unchanged by append</small>
            {:else if queue}
              <button disabled={busy||!profilesReady||!!draftDirty||!!editConflict||!replaceCapacityOk} onclick={()=>openQueueAction('start')}>Start queue</button>
              <small class="smx-meta">Starts with {labelFor(profile)}</small>
            {:else}
              <small class="smx-meta">Saved queue unavailable. Refresh before changing it.</small>
            {/if}
            {#if queue&&queue.ids.length+appendAdditions.length>queueLimit}
              <small class="smx-meta">Appending would exceed the 20,000 scene queue limit.</small>
            {/if}
          </div>
        {/if}
        {#if queueActionFailure}
          <div class="failure">
            <Notice kind={queueActionFailure.retry?'partial':'conflict'} message={queueActionFailure.message}/>
            {#if queueActionFailure.retry}<button disabled={busy} onclick={()=>void confirmQueueAction()}>Retry queue update</button>{/if}
          </div>
        {/if}
        <div class="work-list">
          {#each pageRows as row (row.id)}
            {@const queued=!!queue?.ids.includes(row.id)}
            <article class="work-row" data-work-id={row.id}>
              <label class="check"><input type="checkbox" aria-label={'Select '+row.title+' for queue'}
                checked={workSelected.includes(row.id)} disabled={busy||!queue||draftDirty||!!editConflict}
                onchange={event=>toggleWork(row.id)}/></label>
              <div class="art smx-media-well smx-media-well--scene"><img alt="" use:poster={{id:row.id,raw:row.screenshot}}/></div>
              <div class="copy">
                <strong>{row.title}</strong>
                <small class="smx-meta">{rowStatus(row)}</small>
                {#if rowSecondary(row)}<small class="smx-meta">{rowSecondary(row)}</small>{/if}
                {#if row.summary?.pending.length}
                  <details class="smx-disclosure"><summary>Incomplete contexts ({row.summary.pending.length})</summary>
                    <ul>{#each row.summary.pending as step}<li>{contextLabel(step.entity.type)} · {step.label} · {step.prompt}</li>{/each}</ul>
                  </details>
                {/if}
              </div>
              <div class="row-actions">
                {#if queued}<button type="button" class="smx-button--compact" disabled>Queued</button>
                {:else if workSelected.includes(row.id)}<button type="button" class="smx-button--compact" aria-pressed="true" disabled={busy||draftDirty||!!editConflict} onclick={()=>toggleWork(row.id)}>Selected</button>
                {:else}<button type="button" class="smx-button--compact" disabled={busy||!queue||draftDirty||!!editConflict||workSelected.length>=queueLimit} onclick={()=>addWork(row.id)}>+ Queue</button>{/if}
                <button type="button" class="smx-button--compact" disabled={busy} onclick={()=>openAvailable(row.id)}>Open</button>
              </div>
            </article>
          {:else}<Notice kind="empty" message="No scenes match this view."/>{/each}
        </div>
        <div class="controls pager">
          <button disabled={currentPage<=1} onclick={()=>{page=currentPage-1}}>Previous page</button>
          <span>Page {currentPage} / {pages}</span>
          <button disabled={currentPage>=pages} onclick={()=>{page=currentPage+1}}>Next page</button>
        </div>
      {:else}
        <Notice kind="loading" message="Loading available work…"/>
      {/if}
    </section>

    <section class="region smx-section active" aria-labelledby="active-queue-heading">
      <div class="region-head">
        <h2 id="active-queue-heading" class="smx-section-title" tabindex="-1" bind:this={activeHeading}>Active queue</h2>
        <span class="smx-meta">{queue?`${queue.ids.length} ${queue.ids.length===1?'scene':'scenes'} · ${labelFor(queue.profile)}`:'No saved queue loaded'}</span>
      </div>
      {#if queueProfileMissing&&queue}
        <Notice kind="conflict" message={`Saved queue profile “${labelFor(queue.profile)}” no longer exists. Resume, reorder and queue writes using it are blocked. Replace the queue from Available work with ${labelFor(profile)} to continue.`}/>
      {/if}
      {#if editConflict}
        <Notice kind="conflict" message="Queue changed elsewhere. The saved queue was refreshed; your staged order and removals were kept for review."/>
        <div class="controls">
          <button data-primary disabled={busy} onclick={reapplyConflict}>Reapply staged changes</button>
          <button disabled={busy} onclick={discardDraft}>Discard staged changes</button>
        </div>
        <details class="conflict-review smx-panel smx-disclosure" open>
          <summary>Review staged order and removals</summary>
          <p>Staged order</p>
          <ol>{#each conflictOrder as title}<li>{title}</li>{/each}</ol>
          <p>Staged removals</p>
          {#if conflictRemoved.length}<ul>{#each conflictRemoved as id}<li>{rowTitle(id)}</li>{/each}</ul>
          {:else}<small class="smx-meta">None</small>{/if}
        </details>
      {:else if draftDirty&&queue}
        <div class="controls">
          <button data-primary disabled={busy||queueProfileMissing} onclick={()=>void saveQueueDraft()}>Save queue changes</button>
          <button disabled={busy} onclick={discardDraft}>Discard</button>
          <small class="smx-meta">Unsaved order/removal changes</small>
        </div>
      {/if}
      {#if editFailure}
        <div class="failure">
          <Notice kind={editFailure.retry?'partial':'conflict'} message={editFailure.message}/>
          {#if editFailure.retry}<button disabled={busy} onclick={()=>void saveQueueDraft()}>Retry save changes</button>{/if}
        </div>
      {/if}
      {#if controlFailure}
        <div class="failure">
          <Notice kind={controlFailure.retry?'partial':'conflict'} message={controlFailure.message}/>
          {#if controlFailure.retry}<button disabled={busy} onclick={retryControl}>{controlFailure.action==='restart'?'Retry restart':controlFailure.action==='open'?'Retry open':'Retry skip'}</button>{/if}
        </div>
      {/if}
      {#if queue&&queue.ids.length}
        <div class="controls active-controls">
          <button disabled={busy||draftDirty||!!editConflict||queueProfileMissing} onclick={requestRestart}>Restart queue</button>
          {#if queueEnded(queue)&&!draftDirty&&!editConflict}
            <Notice kind="partial" message="Queue finished. No current scene; restart to review from the first saved scene."/>
          {/if}
        </div>
        {#if scanLoading&&!scanDone}<Notice kind="loading" message={'Loading saved scene progress… '+scanLoaded}/>{/if}
        {#if scanError}<Notice kind="partial" message={'Review progress unavailable: '+scanError}/>{/if}
        <div class="active-list">
          {#each activeRows as item (item.id)}
            {@const title=item.row?.title??rowTitle(item.id)}
            {@const missing=rowMissing(item.id)}
            {@const isCurrent=item.current}
            <article class="active-row{isCurrent?' smx-current-step':''}" class:current={isCurrent} class:missing={missing}
              aria-current={isCurrent?'step':undefined} data-queue-id={item.id} data-queue-index={item.index}>
              <label class="check"><input type="checkbox"
                aria-label={'Select '+title+' for Batch Organized'} checked={batchSelected.includes(item.id)}
                disabled={busy||batchWorking||missing} onchange={event=>toggleBatch(item.id,event.currentTarget.checked)}/></label>
              <span class="ordinal smx-meta smx-numeric">{String(item.index+1).padStart(2,'0')}</span>
              <div class="art smx-media-well smx-media-well--scene"><img alt="" use:poster={{id:item.id,raw:item.row?.screenshot}}/></div>
              <div class="copy">
                <strong>{title}</strong>
                <small class="smx-meta">{item.position} · {activeProgressText(item.row)}</small>
                {#if isCurrent}<span class="current-marker">Current</span>{/if}
                {#if missing}<small class="smx-meta">Unavailable scene · remove explicitly or skip this cursor item</small>{/if}
                {#if isCurrent&&missing}
                  <button disabled={busy||queueProfileMissing||draftDirty||!!editConflict} onclick={()=>void skipMissing()}>Skip unavailable</button>
                {/if}
              </div>
              <div class="row-actions">
                <button type="button" class="smx-button--compact" aria-label={'Move '+title+' up'} disabled={busy||item.index===0||queueProfileMissing||!!editConflict} onclick={()=>stageMove(item.index,-1)}>↑</button>
                <button type="button" class="smx-button--compact" aria-label={'Move '+title+' down'} disabled={busy||item.index>=(activeQueue?.ids.length??1)-1||queueProfileMissing||!!editConflict} onclick={()=>stageMove(item.index,1)}>↓</button>
                <button type="button" class="smx-button--compact" aria-label={'Remove '+title+' from queue'} disabled={busy||queueProfileMissing||!!editConflict} onclick={()=>stageRemove(item.index)}>Remove</button>
                <button type="button" class="smx-button--compact" disabled={busy||!profilesReady||queueProfileMissing||draftDirty||!!editConflict||missing} onclick={()=>void openQueueIndex(item.index)}>Open</button>
              </div>
            </article>
          {/each}
        </div>
      {:else if queueLoaded&&queue&&!queue.ids.length}
        <Notice kind="empty" message="No saved queue. Select available work to start one."/>
      {:else if queueLoading}
        <Notice kind="loading" message="Reading the saved queue…"/>
      {:else if queueError}
        <Notice kind="error" message="Saved queue unavailable."/>
      {/if}

      <section class="batch-panel smx-section" aria-label="Batch Organized">
        <div class="region-head">
          <h2 class="smx-section-title">Batch Organized</h2>
          <span>{batchSelected.length} active {batchSelected.length===1?'scene':'scenes'} selected for batch</span>
        </div>
        <p class="smx-hint">Applies only the native Organized field to explicit active-queue selections using per-scene read-back and review. It never saves queue order or review answers.</p>
        <div class="controls">
          <label>Organized
            <select aria-label="Organized" bind:value={value} disabled={busy||batch.length>0}>
              <option value={true}>Yes</option><option value={false}>No</option>
            </select>
          </label>
          <button disabled={busy||!validBatchSelected.length||batch.length>0} onclick={()=>void stageBatch(validBatchSelected)}>Stage selected ({validBatchSelected.length})</button>
          {#if batch.length}<button disabled={busy} onclick={()=>{batch=[]}}>Clear batch</button>{/if}
        </div>
        {#if batchWorking}<Notice kind="loading" message="Processing selected scenes…"/>{/if}
        {#each batch as item (item.id)}
          <div class="batch-item smx-panel">
            <strong>{item.title}</strong>
            {#if item.status==='ready'&&item.review}
              <label class="batch-check"><input type="checkbox" checked={item.checked} disabled={busy||item.review.before===item.review.after}
                onchange={event=>{batch=batch.map(entry=>entry.id===item.id?{...entry,checked:event.currentTarget.checked}:entry)}}/> Commit this scene</label>
              <Review changes={[{label:'Organized',before:String(item.review.before),after:String(item.review.after)}]}/>
            {:else if item.status==='saved'}<Notice kind="success" message="Saved and verified"/>
            {:else if item.status==='unchanged'}<Notice kind="success" message="Already matches the selected value"/>
            {:else}<Notice kind="conflict" message={item.error??'Unresolved'}/><button disabled={busy} onclick={()=>void stageBatch([item.id])}>Re-stage this scene</button>{/if}
          </div>
        {/each}
        {#if batch.length}
          <button data-primary disabled={busy||!batch.some(item=>item.status==='ready'&&item.checked)} onclick={()=>void commitBatch()}>Commit selected scenes</button>
        {/if}
      </section>
    </section>
  </div>
</section>

<Confirm bind:this={queueConfirm}
  title={queueActionPreview?.title??'Update saved queue?'}
  action={queueActionPreview?.action??'Confirm'}
  confirm={()=>void confirmQueueAction()}
  cancel={()=>queueAction=undefined}>
  {#if queueActionPreview}
    <p><strong>{queueActionPreview.count} {queueActionPreview.count===1?'scene':'scenes'}</strong> · profile {queueActionPreview.profileLabel}</p>
    {#if queueActionPreview.skipped}<p>{queueActionPreview.skipped} already queued {queueActionPreview.skipped===1?'scene is':'scenes are'} skipped.</p>{/if}
    {#if queueActionPreview.profileNote}<p>{queueActionPreview.profileNote}</p>{/if}
    <p>{queueActionPreview.cursorNote}</p>
    <ol class="preview-list">
      {#each queueActionPreview.ids as id}
        <li>{byId.get(id)?.title??('Scene #'+id)} <small class="smx-meta">#{id}</small></li>
      {/each}
    </ol>
  {/if}
</Confirm>
<Confirm bind:this={restartConfirm} title="Restart saved queue?" action="Restart" confirm={()=>void performRestart()}>
  <p>Set the saved cursor to position 1 without changing queue membership, order, profile or any scene review answers.</p>
</Confirm>

<style>
  .workspace {min-width:0}
  header,.controls,.region-head,.filter-note,.selection-tray,.failure {display:flex;align-items:center;gap:var(--space-2);flex-wrap:wrap;min-width:0}
  header,.region-head {justify-content:space-between}
  .jump {display:none;justify-self:start}
  .queue-grid {display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,0.88fr);gap:var(--space-6);align-items:start;min-width:0}
  .region {min-width:0}
  .available {padding-right:4px}
  .active {border-left:var(--border-width) solid var(--line);padding-left:20px}
  .filter-note {padding:var(--space-2) 0;border-top:var(--border-width) solid var(--line);border-bottom:var(--border-width) solid var(--line)}
  .filter-note>span:first-child {font-weight:600;color:var(--ink)}
  .selection-tray strong {min-width:0}
  .failure {align-items:flex-start}
  .failure :global(div) {flex:1 1 240px}
  .work-list,.active-list {display:grid;min-width:0}
  .work-row,.active-row {display:grid;gap:10px;align-items:center;padding:10px 0;border-bottom:var(--border-width) solid var(--line);min-width:0}
  .work-row {grid-template-columns:auto 96px minmax(0,1fr) auto}
  .active-row {grid-template-columns:auto auto 80px minmax(0,1fr) auto;padding:var(--space-2);border-style:solid;border-width:var(--border-width)}
  .active-row:not(.smx-current-step):not(.missing) {border-color:transparent}
  .active-row.missing {border-style:dashed;border-color:var(--danger)}
  .check {display:grid;place-items:center;min-width:24px;min-height:32px;cursor:pointer}
  .art {min-width:0}
  .copy {display:grid;gap:2px;min-width:0}
  .copy strong {font-weight:600;overflow-wrap:anywhere}
  .copy small {overflow-wrap:anywhere}
  .copy button {justify-self:start}
  .current-marker {justify-self:start;padding:1px 6px;background:var(--accent);color:var(--bg);font-size:var(--text-micro);line-height:var(--leading-micro);font-weight:700}
  .row-actions {display:flex;flex-wrap:wrap;gap:var(--space-1);justify-content:flex-end;min-width:0}
  .pager {justify-content:space-between}
  .pager span {color:var(--sub);font-size:var(--text-meta)}
  details {font-size:var(--text-meta);color:var(--sub)}
  details summary {min-height:24px;padding:2px 0}
  details ul,details ol {margin:var(--space-1) 0;padding-left:20px}
  .batch-panel {border-top:var(--border-width) solid var(--line);padding-top:14px}
  .batch-item {display:grid;gap:var(--space-2)}
  .batch-check {display:flex;align-items:center;gap:6px;margin:0}
  .batch-check input {margin:0}
  .preview-list {max-height:260px;overflow:auto;padding-left:24px}
  .preview-list li {overflow-wrap:anywhere;margin:2px 0}
  @media(max-width:960px){
    .queue-grid {grid-template-columns:minmax(0,1fr)}
    .active {border-left:0;border-top:var(--border-width) solid var(--line);padding-left:0;padding-top:var(--space-4)}
    .jump {display:inline-flex}
  }
  @media(max-width:560px){
    .work-row {grid-template-columns:auto 72px minmax(0,1fr)}
    .work-row .row-actions {grid-column:2/-1;justify-content:flex-start}
    .active-row {grid-template-columns:auto auto 64px minmax(0,1fr)}
    .active-row .row-actions {grid-column:2/-1;justify-content:flex-start}
    .region-head {align-items:flex-start}
  }
</style>
