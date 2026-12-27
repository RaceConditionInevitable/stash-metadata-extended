<script lang="ts">
  import {z} from 'zod'
  import {diagnosticText} from "../rules/diagnostics"
  import {readRules,ruleLibrary,rulesForScene} from "../../adapters/stash/rules"
  import {builtInConfig} from "../../core/questionnaire"
  import type {RuleConfig} from "../../core/rules/config"
  import {onDestroy,tick,untrack} from 'svelte'
  import type {SceneDetail,Named} from '../../adapters/stash/probe'
  import {safeSceneUrl,type TagEdits,type NativeChoice,beginEdit,sceneDocument,type EditSession,type SceneReview} from '../../adapters/stash/sceneEdit'
  import {sceneReader} from '../../adapters/stash/scenes'
  import type {Upload} from '../../adapters/stash/artwork'
  import {metadataSchema,answerLabel} from '../../core/sceneEdit'
  import {paths,image} from '../taxonomy/catalog'
  import Notice from '../shared/Notice.svelte'
  import Field from '../shared/Field.svelte'
  import Review from '../shared/Review.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Metadata from './Metadata.svelte'
  import SceneTags from './SceneTags.svelte'
  import Facts from './Facts.svelte'
  import Characters from './Characters.svelte'

  import {navigateEditor,type WorkflowMode} from '../../plugin/routes'
  import {cache,recover,forget,exportDraft,hasRecovery,ProfileChanged} from '../../adapters/stash/draft'
  import {questionnaire,syncSelections,guidedSequence,type Profile} from '../../core/questionnaire'
  import Soundtrack from './Soundtrack.svelte'
  import Guidance from './Guidance.svelte'
  import TaggingSplit from './TaggingSplit.svelte'
  import Roster from './Roster.svelte'
  import Timeline from '../shared/Timeline.svelte'
  import type {TimelineLane} from '../shared/editing'
  import {timingOf} from '../../core/time'
  import {newCharacter} from '../../core/model'
  import {addOccurrence,characterName,occurrenceReferenceIssues,referencedPerformers,rosterLinks} from '../../core/identity'
  import {performerRepository} from '../../adapters/stash/performers'
  import Picture from '../taxonomy/Picture.svelte'
  import type {Category} from '../../core/taxonomy'
  import {queueState,QueueWriteRetry,QueueWriteConflict,type Queue} from '../../adapters/stash/queue'
  import {preferredProfile} from '../../core/preferences'
  import {usePreferences} from '../preferences'

  let {mode,focusId,row,video,primary,update,guard,player}:{mode?:WorkflowMode,focusId?:string,player:import("svelte").Snippet<[number|undefined]>,row:SceneDetail,video?:HTMLVideoElement,primary:boolean,
    update:(next:SceneDetail)=>void,guard:(value:boolean)=>void}=$props()
  const prefs=usePreferences()
  let session=$state<EditSession>(),proposal=$state<SceneReview>()
  let uploads=$state<Upload[]>([]),people=$state<Named[]>([])
  let tagEdits=$state<TagEdits>({add:[],remove:[]})
  let urlList=$state<HTMLDivElement>()
  async function addUrl(){
    session?.metadata.urls.push('')
    await tick()
    const inputs=urlList?.querySelectorAll('input')
    inputs?.[inputs.length-1]?.focus()
  }
  let characters=$state<Characters>()
  let restore=$state<string[]>([]),deleted=$state<string[]>([])
  let requestedIdentify=$state<string|undefined>(typeof history.state?.smxIdentify==='string'?history.state.smxIdentify:undefined)
  let chosen=$state<'Overview'|'Characters'|'Relationships'|'Soundtrack'>()
  let busy=$state(false),error=$state(''),success=$state(false)
  let cancelCopy:Confirm,cancel:Confirm,reviewHeading=$state<HTMLHeadingElement>()
  const controller=new AbortController()
  onDestroy(()=>controller.abort())
  const stored=$derived.by(()=>{
    try {return sceneDocument(row)} catch {return undefined}
  })
  $effect(()=>{
    if(focusId) chosen=focusId==='soundtrack'?'Soundtrack':'Relationships'
  })
  const panel=$derived(chosen??(focusId==='soundtrack'?'Soundtrack':focusId?'Relationships':'Overview'))
  const document=$derived(session?.draft??stored)
  const identityConflicts=$derived(document?occurrenceReferenceIssues(document):[])
  let outsideProfiles=$state<Named[]>([])
  const availablePeople=$derived(session?people:[...row.performers,...outsideProfiles])
  $effect(()=>{
    const current=row
    const ids=rosterLinks(stored,current.performers).detached.flatMap(c=>c.performerId?[c.performerId]:[])
    const lookup=new AbortController()
    outsideProfiles=[]
    if(ids.length) void performerRepository(lookup.signal).profiles(ids)
      .then(rows=>{if(!lookup.signal.aborted)outsideProfiles=rows})
      .catch(()=>{/* Repair can still be attempted directly. */})
    return ()=>lookup.abort()
  })
  const missing=$derived(stored?.characters.filter(c=>c.performerId &&
    !row.performers.some(p=>p.id===c.performerId) && !restore.includes(c.performerId) &&
    document?.characters.some(d=>d.id===c.id && d.performerId===c.performerId))??[])
  const statusSummary=$derived(['answered','reviewed-unknown','not-applicable','unreviewed'].map(status=>{
    const n=document?.reviewStates.filter(r=>r.status===status).length??0
    return n?n+' '+status.replaceAll('-',' '):''
  }).filter(Boolean).join(' · '))
  const counts=$derived(document?.characters.length??0)
  const unlinkedPeople=$derived(rosterLinks(document,row.performers).nativeOnly)
  let profile=$state<Profile>(typeof history.state?.profile==='string'?history.state.profile:prefs.preferences.values.tagging.profile)
  let configuration=$state<RuleConfig>(builtInConfig),categories=$state<Category[]>([])
  let characterEditorOpen=$state(false)
  let selectedCharacter=$state<string>(history.state?.smxCharacter??''),selectedAppearance=$state('')
  const queueOriginSchema=z.object({scene:z.string(),profile:z.string(),cursor:z.int().nonnegative(),revision:z.int().nonnegative()})
  type QueueOrigin=z.infer<typeof queueOriginSchema>
  let queueOrigin=$state<QueueOrigin|undefined>(queueOriginSchema.safeParse(history.state?.smxQueue).data)
  const storedQueueMode=history.state?.smxQueueMode
  let queueMode=$state<'guided'|'free-form'>(storedQueueMode==='guided'||storedQueueMode==='free-form'?storedQueueMode:untrack(()=>mode)==='guided'?'guided':'free-form')
  let pendingAdvance=$state<{origin:QueueOrigin;delta:number;sceneSaved?:boolean}|undefined>()
  let queueFailure=$state<{message:string;retry:boolean}|undefined>()
  let loadNotice=$state(typeof history.state?.smxNotice==='string'?history.state.smxNotice:'')
  let position=$state(0),queue=$state<Queue>()
  let timingSelection=$state<TimelineLane['record']&{range?:number}>()
  $effect(()=>{
    const player=video
    if(!player)return
    const sync=()=>position=player.currentTime
    player.addEventListener('timeupdate',sync);player.addEventListener('seeked',sync);sync()
    return ()=>{player.removeEventListener('timeupdate',sync);player.removeEventListener('seeked',sync)}
  })
  const lanes=$derived.by(()=>{
    const doc=document
    if(!doc||!primary)return []
    const result:TimelineLane[]=[]
    for(const a of doc.appearances){
      const owner=doc.characters.find(c=>c.id===a.characterId)
      result.push({id:'appearance:'+a.id,label:(owner?characterName(owner,availablePeople):'Character')+' / '+a.label,record:{kind:'appearance',id:a.id},editable:!!session,timing:timingOf(a),intervals:a.intervals})
    }
    for(const f of doc.assignments){const def=session?.context.definitions.definitions.find(d=>d.key===f.tagKey);const sig=def?.signatures.find(s=>s.id===f.signatureId);if(sig?.intervalPolicy==='forbidden')continue;result.push({id:'assignment:'+f.id,label:def?.displayName??f.tagKey,record:{kind:'assignment',id:f.id},editable:!!session,timing:timingOf(f),intervals:f.intervals})}
    for(const u of doc.songUsages)result.push({id:'song_usage:'+u.id,label:u.label??'Song usage',record:{kind:'song_usage',id:u.id},editable:!!session,timing:timingOf(u),intervals:u.intervals})
    return result
  })
  function selectEntity(character:string,appearance?:string){
    selectedCharacter=character;selectedAppearance=appearance??document?.appearances.find(a=>a.characterId===character)?.id??''
    if(guided&&step?.entity.type!=='scene'){
      const target=(appearance?plan?.visible.find(s=>s.entity.type==='appearance'&&s.entity.id===appearance):undefined)??plan?.visible.find(s=>s.id===step?.id&&s.entity.id===(step?.entity.type==='appearance'?selectedAppearance:character))??plan?.visible.find(s=>s.entity.id===(appearance?selectedAppearance:character))
      if(target)cursor=target.key
    }
  }
  function openSelection(){characterEditorOpen=true;chosen='Characters';if(guided)navigate('edit')}
  function addUnknown(){
    if(!session)return
    let n=1;while(session.draft.characters.some(c=>c.label==='Unknown '+n))n++
    const {character,appearance}=newCharacter(crypto.randomUUID(),crypto.randomUUID(),'Unknown '+n)
    session.draft.characters.push(character);session.draft.appearances.push(appearance);selectEntity(character.id,appearance.id)
  }
  function selectLane(id:string,range?:number){
    const lane=lanes.find(l=>l.id===id);if(!lane||!session||proposal)return
    timingSelection={...lane.record,range}
    if(lane.record.kind==='appearance'){const a=session.draft.appearances.find(a=>a.id===lane.record.id);if(a){selectEntity(a.characterId,a.id);openSelection()}}
    else {chosen=lane.record.kind==='assignment'?'Relationships':'Soundtrack';if(lane.record.kind==='assignment')selectedFact=lane.record.id;if(guided)navigate('edit')}
  }
  $effect(()=>{if(guided&&step){const ref=step.entity;if(ref.type==='character'){selectedCharacter=ref.id;selectedAppearance=document?.appearances.find(a=>a.characterId===ref.id)?.id??''}else if(ref.type==='appearance'){selectedAppearance=ref.id;selectedCharacter=document?.appearances.find(a=>a.id===ref.id)?.characterId??''}}})
  let cursor=$state('' ),recovered=$state(false),stale=$state(false),uncached=$state(false)
  let changedProfile=$state(false)
  let previous:WorkflowMode='edit'
  let workflowHeading=$state<HTMLHeadingElement>()
  const guided=$derived(mode==='guided')
  const plan=$derived.by(()=>{
    if(!session)return undefined
    const result=questionnaire(session.draft,session.context,profile,configuration,categories,!!mode,people)
    return {...result,visible:guidedSequence(result.visible,session.draft,profile,configuration)}
  })
  $effect(()=>{if(plan?.valid && error.startsWith('Cannot save scene · assignments'))error=''})
  let priorFacts:EditSession['draft']['assignments']|undefined
  $effect(()=>{
    const draft=session?.draft
    if(!draft || !mode) {priorFacts=undefined;return}
    const current=$state.snapshot(draft.assignments)
    const previous=priorFacts
    if(!previous) {priorFacts=current;return}
    if(!plan?.valid || JSON.stringify(previous)===JSON.stringify(current)) return
    priorFacts=current
    const steps=plan.complete
    untrack(()=>syncSelections(draft,steps,previous))
  })
  const step=$derived(plan?.visible.find(s=>s.key===cursor)??plan?.visible[0])
  const guidedContext=$derived(guided?step?.key:undefined)
  $effect(()=>{if(guidedContext)characterEditorOpen=false})
  function navigate(next?:WorkflowMode,replace=false) {
    if(next==='guided')queueMode='guided'
    else if(next==='edit')queueMode='free-form'
    if(queueOrigin)history.replaceState({...history.state,smxQueueMode:queueMode},'')
    navigateEditor(row.id,profile,next,replace)
  }
  $effect(()=>{
    const stored=history.state?.smxQueueMode
    if(stored==='guided'||stored==='free-form')queueMode=stored
    else if(mode==='guided')queueMode='guided'
    else if(mode==='edit')queueMode='free-form'
  })
  $effect(()=>{
    const next=mode
    if(!next) {
      // Browser Back can leave the workflow on the same scene without unmounting its player.
      if(untrack(()=>!!session)) reset()
      stale=false
      changedProfile=false
      return
    }
    if(!primary) return
    untrack(()=>void run(async()=>{
      await startEdit()
      if(!session || controller.signal.aborted || mode!==next) return
      guard(true)
      if(next==='review') {
        if(!proposal) await review()
      } else {
        previous=next
        proposal=undefined
        await tick()
        workflowHeading?.focus()
      }
    }))
  })
  $effect(()=>{
    if(!session || stale || !mode) return
    try {
      cache({base:session.baseline,profile,cursor,draft:session.draft,metadata:session.metadata,
        uploads,restore,tagEdits},configuration.revision)
      uncached=false
    } catch {uncached=true}
  })
  function discardCopy(){
    forget(row.id)
    stale=false
    changedProfile=false
    void run(startEdit)
  }
  function reset(){
    guard(false)
    if(mode) {
      try {forget(row.id)} catch { /* Storage is unavailable. */ }
      navigate(undefined,true)
      if(history.state?.smxOriginOccurrence) {
        const state={...history.state}
        delete state.smxOriginOccurrence
        history.replaceState(state,'')
      }
    }
    cursor=''
    recovered=false
    uncached=false
    selectedFact=undefined
    characterEditorOpen=false
    clearLinkChoices()
    session=undefined
    proposal=undefined
    error=''
    tagEdits={add:[],remove:[]}
    uploads=[]
    people=[]
    restore=[]
    deleted=[]
  }
  async function run(action:()=>Promise<void>){
    busy=true
    error=''
    success=false
    try {await action()}
    catch(e) {
      error=e instanceof Error && e.name!=='ZodError'?e.message:'Invalid data. Check your fields and the scene version.'
    } finally {busy=false}
  }
  function profileName(id:string){
    return configuration.profiles.find(profile=>profile.id===id)?.label??id
  }
  function dismissLoadNotice(){
    loadNotice=''
    if(typeof history.state?.smxNotice==='string'){
      const state={...history.state}
      delete state.smxNotice
      history.replaceState(state,'')
    }
  }
  function persistDraft(){
    if(!session||!mode)return true
    try {
      cache({base:session.baseline,profile,cursor,draft:session.draft,metadata:session.metadata,
        uploads,restore,tagEdits},configuration.revision)
      uncached=false
      return true
    } catch {uncached=true;return false}
  }
  async function startEdit(migrate=false){
    if(session) return
    const next=await beginEdit(row,paths,controller.signal)
    configuration=rulesForScene(await readRules(controller.signal),next.mappings)
    categories=(await ruleLibrary(paths,controller.signal)).categories
    if(controller.signal.aborted) return
    people=next.knownPeople
    if(!mode && hasRecovery(row.id)) {
      throw Error('A draft already exists in this tab. Open Guided tagging to resume or discard it.')
    }
    let copiedProfile=false
    if(mode) {
      try {
        const copy=recover(next,migrate,configuration.revision)
        if(copy) {
          copiedProfile=true
          profile=copy.profile
          cursor=copy.cursor
          next.draft=copy.draft
          next.metadata=copy.metadata
          const known=new Set(people.map(person=>person.id))
          const requested=referencedPerformers(copy.draft).filter(id=>!known.has(id))
          people=[...people,...await performerRepository(controller.signal).profiles(requested)]
          restore=copy.restore
          uploads=copy.uploads
          tagEdits=copy.tagEdits
          recovered=true
          stale=false
          changedProfile=false
        }
      } catch(e) {
        if(e instanceof DOMException) uncached=true
        else {
          changedProfile=e instanceof ProfileChanged
          stale=true
          return
        }
      }
    }
    if(!copiedProfile&&!configuration.profiles.some(entry=>entry.id===profile))
      profile=preferredProfile(profile,configuration.profiles)
    session=next
    guard(true)
    if(requestedIdentify) {
      const id=requestedIdentify
      requestedIdentify=undefined
      const historyState={...history.state}
      delete historyState.smxIdentify
      history.replaceState(historyState,'')
      chosen='Characters'
      await tick()
      if(next.draft.characters.some(c=>c.id===id&&c.identityStatus==='unknown')) characters?.identify(id)
      else error='That unidentified occurrence no longer exists. Review the current roster.'
    }
    queue=await queueState(controller.signal).catch(()=>undefined)
    queueFailure=undefined
    pendingAdvance=undefined
  }
  function characterAction(action:(view:Characters)=>void){
    return run(async()=>{
      await startEdit()
      if(!mode||guided) navigate('edit')
      chosen='Characters'
      await tick()
      if(characters) action(characters)
    })
  }
  function relink(id:string){
    return run(async()=>{
      const person=await sceneReader(controller.signal).performer(id)
      if(!person) {
        deleted.push(id)
        return
      }
      await startEdit()
      if(!people.some(p=>p.id===id)) people.push(person)
      restore.push(id)
    })
  }
  function adopt(rows:Named[]){
    return run(async()=>{
      await startEdit()
      if(!session)return
      for(const person of rows) {
        const occurrence=addOccurrence(session.draft,person.id,()=>crypto.randomUUID())
        selectEntity(occurrence.characterId,occurrence.appearanceId)
      }
      if(!guided)chosen='Characters'
      if(!mode)navigate('edit')
    })
  }
  function finishMerge(next:EditSession['draft'],hasFactIssues:boolean) {
    if(!session)return
    priorFacts=structuredClone(next.assignments)
    session.draft=next
    if(hasFactIssues) {
      chosen='Relationships'
      if(guided)navigate('edit')
    }
  }
  let selectedFact=$state<string>()
  let tagChoices=$state<Record<string,NativeChoice>>({})
  let performerChoices=$state<Record<string,NativeChoice>>({})
  const unresolvedChoices=$derived(proposal?.unresolved.length??0)
  function clearLinkChoices(){tagChoices={};performerChoices={}}
  function chooseLink(kind:'tag'|'performer',id:string,choice:NativeChoice){
    if(kind==='tag')tagChoices={...tagChoices,[id]:choice}
    else performerChoices={...performerChoices,[id]:choice}
    void review(true)
  }
  function review(keepChoices=false){
    return run(async()=>{
      if(!session) return
      if((await readRules(controller.signal)).revision!==configuration.revision) throw Error('Rules or profiles changed. Pause and resume to migrate this draft.')
      if(plan?.limit) throw Error('Rule configuration or evaluation is invalid. Review Rules & Profiles before saving.')
      if(plan?.blocked) throw Error('Hard rule validation or conflicting evidence blocks saving. Review diagnostics and correct the draft.')
      if(plan?.conflicts.length) throw Error('Clear explicit none or correct the selection for '+plan.conflicts.map(s=>s.id+' · '+s.label).join(', '))
      if(plan?.valid && session.draft.assignments.some(f=>f.status==='draft'&&!stored?.assignments.some(old=>old.id===f.id))) throw Error('Confirm new assignments before reviewing scene changes.')
      const valid=metadataSchema.safeParse(session.metadata)
      if(!valid.success) throw Error('Check the date and enter a whole rating from 1 to 100, or leave it blank.')
      if(!keepChoices) clearLinkChoices()
      try {
        proposal=await session.review($state.snapshot(session.draft),valid.data,$state.snapshot(uploads),$state.snapshot(restore),$state.snapshot(tagEdits),{
          tags:$state.snapshot(tagChoices),performers:$state.snapshot(performerChoices)
        })
      } catch(error) {
        proposal=undefined
        throw error
      }
      if(!keepChoices && mode && mode!=='review') navigate('review',history.state?.smxOriginOccurrence===true)
      if(!keepChoices) await tick()
      if(!keepChoices) reviewHeading?.focus()
    })
  }
  const queued=$derived(!!queueOrigin&&queueOrigin.scene===row.id)
  const queueAligned=$derived(queued&&!!queue&&!!queueOrigin&&queue.profile===queueOrigin.profile&&
    queue.revision===queueOrigin.revision&&queue.cursor===queueOrigin.cursor&&queue.ids[queue.cursor]===row.id)
  const queueProfileMismatch=$derived(queued&&!!queue&&profile!==queue.profile)
  const queuePositionLabel=$derived(queueOrigin?`Queue ${queueOrigin.cursor+1} / ${queue?queue.ids.length:'?'}`:'')
  const queueOriginProfileName=$derived(queueOrigin?profileName(queue?.profile??queueOrigin.profile):'')
  const queuePreviousDisabled=$derived(busy||uncached||!mode||!queueAligned||!queueOrigin||queueOrigin.cursor<=0||!!proposal)
  const queueSkipDisabled=$derived(busy||uncached||!mode||!queueAligned||!!proposal)
  async function queueAdvance(delta:number,origin=queueOrigin){
    if(!origin)return {ok:false as const,message:'This scene was not opened from the saved queue.',retry:false}
    let fresh:Queue
    try {fresh=await queueState(controller.signal)}
    catch(e){return {ok:false as const,message:e instanceof Error?e.message:'Cannot read the saved queue.',retry:false}}
    if(fresh.profile!==origin.profile||fresh.revision!==origin.revision||fresh.cursor!==origin.cursor||fresh.ids[fresh.cursor]!==row.id){
      queue=fresh
      return {ok:false as const,message:'Saved queue changed since this scene opened. Review the queue before advancing.',retry:false}
    }
    const next=fresh.cursor+delta
    if(next<0||next>fresh.ids.length)return {ok:false as const,message:'Queue boundary reached.',retry:false}
    const target=fresh.ids[next]
    if(target!==undefined){
      try {
        const detail=await sceneReader(controller.signal).detail(target)
        if(!detail)return {ok:false as const,message:'The next saved scene is unavailable. Remove or skip it in the queue before advancing.',retry:false}
      } catch {
        return {ok:false as const,message:'The next saved scene could not be verified. Review the queue before advancing.',retry:true}
      }
    }
    try {
      const saved=await queueState(controller.signal,{...fresh,revision:fresh.revision+1,cursor:next})
      queue=saved
      return {ok:true as const,queue:saved}
    } catch(e){
      if(e instanceof QueueWriteRetry)
        return {ok:false as const,message:e.message,retry:true}
      if(e instanceof QueueWriteConflict){
        try {queue=await queueState(controller.signal)} catch { /* keep prior snapshot */ }
        return {ok:false as const,message:e.message,retry:false}
      }
      return {ok:false as const,message:e instanceof Error?e.message:'Queue could not be updated.',retry:false}
    }
  }
  function finishAdvance(saved:Queue,notice=''){
    guard(false)
    pendingAdvance=undefined;queueFailure=undefined
    if(saved.cursor>=saved.ids.length){
      queueOrigin=undefined
      const state={...history.state}
      delete state.smxQueue;delete state.smxDetail;delete state.smxSteps;delete state.smxGuided
      if(notice)state.smxNotice=notice
      else delete state.smxNotice
      history.pushState(state,'','#queue')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      return
    }
    const nextId=saved.ids[saved.cursor]
    const nextOrigin={scene:nextId,profile:saved.profile,cursor:saved.cursor,revision:saved.revision}
    queueOrigin=nextOrigin
    const nextMode=queueMode
    const state={...history.state,smxDetail:nextId,smxGuided:nextMode==='guided',smxQueueMode:nextMode,profile:saved.profile,smxQueue:nextOrigin}
    if(notice)state.smxNotice=notice
    else delete state.smxNotice
    history.replaceState(state,'',location.hash)
    navigateEditor(nextId,saved.profile,nextMode==='guided'?'guided':'edit',true)
  }
  async function advance(delta:number){
    if(!queued||!queueOrigin)return
    if(!persistDraft())throw Error('Latest edits could not be cached. Keep this tab open before moving in the queue.')
    const origin={...queueOrigin}
    const result=await queueAdvance(delta,origin)
    if(!result.ok){
      queueFailure={message:'Queue was not updated: '+result.message,retry:result.retry}
      pendingAdvance=result.retry?{origin,delta}:undefined
      return
    }
    finishAdvance(result.queue)
  }
  async function retryAdvance(){
    if(!pendingAdvance||busy)return
    const pending={...pendingAdvance}
    busy=true;queueFailure=undefined;error=''
    try {
      const result=await queueAdvance(pending.delta,pending.origin)
      if(!result.ok){
        queueFailure={message:(pending.sceneSaved?'Scene saved and verified, but queue was not advanced: ':'Queue was not updated: ')+result.message,retry:result.retry}
        if(!result.retry)pendingAdvance=undefined
        return
      }
      finishAdvance(result.queue)
    } finally {busy=false}
  }
  function viewQueue(){
    if(!persistDraft()){error='Latest edits could not be cached. Keep this tab open before viewing the queue.';return}
    guard(false)
    location.hash='#queue'
  }
  function save(next=false){
    return run(async()=>{
      const reviewed=proposal
      if(!reviewed)return
      if((await readRules(controller.signal)).revision!==configuration.revision) throw Error("Rules or profiles changed. Pause and resume to migrate this draft.")
      try {await reviewed.save()}
      catch(error) {proposal=undefined;clearLinkChoices();throw error}
      const origin=queueOrigin?{...queueOrigin}:undefined
      let detailError=''
      let current:SceneDetail|null=null
      try {current=await sceneReader(controller.signal).detail(row.id)}
      catch {detailError='Scene saved and verified, but the refreshed scene details could not be loaded. Reload before editing.'}
      proposal=undefined
      clearLinkChoices()
      reset()
      success=true
      if(current)update(current)
      else error=detailError||'Scene saved and verified, but the refreshed scene could not be loaded. Reload before editing.'
      if(!next||!origin)return
      const result=await queueAdvance(1,origin)
      if(!result.ok){
        queueFailure={message:'Scene saved and verified, but queue was not advanced: '+result.message,retry:result.retry}
        pendingAdvance=result.retry?{origin,delta:1,sceneSaved:true}:undefined
        return
      }
      finishAdvance(result.queue,detailError)
    })
  }
</script>

{#if queued}
  <div class="queue-header">
    <strong>{queuePositionLabel}</strong>
    <span>{queueOriginProfileName}{#if queueProfileMismatch} · editing {profileName(profile)}{/if}</span>
    <button disabled={queuePreviousDisabled} onclick={()=>run(()=>advance(-1))}>Previous scene</button>
    <button disabled={queueSkipDisabled} onclick={()=>run(()=>advance(1))}>Skip scene</button>
    <button disabled={busy} onclick={viewQueue}>View queue</button>
  </div>
{/if}
{#if !session}
  <div class="edit">
    {#if !mode}
      <button data-primary disabled={busy || !primary || stored===undefined} onclick={()=>navigate('guided')}>Guided tagging</button>
      <button disabled={busy || !primary || stored===undefined} onclick={()=>focusId?run(startEdit):navigate('edit')}>Edit scene</button>
    {:else if stale}
      <button onclick={()=>cancelCopy.show()}>Discard recovery copy</button>
    {:else if !busy && primary}
      <button onclick={()=>run(startEdit)}>Retry</button>
    {/if}
  </div>
{/if}
<TaggingSplit>
  {#snippet left()}
    {@render player(stored===undefined?undefined:counts)}
    {#if session}
      <Timeline duration={session.context.durationSeconds} {position} {lanes} seek={seconds=>{if(video){video.currentTime=seconds;position=video.currentTime}}} select={selectLane}/>
      <Roster doc={session.draft} {stored} native={row.performers} {people} {uploads}
        character={selectedCharacter} appearance={selectedAppearance} select={selectEntity} open={openSelection} add={addUnknown}
        adopt={person=>adopt([person])} adoptAll={()=>adopt(unlinkedPeople)} disabled={busy||!!proposal}/>
    {/if}
  {/snippet}
  {#snippet right()}
<div class="editor">
  {#if queued&&queue&&!queueAligned}
    <Notice kind="conflict" message="Saved queue changed since this scene opened. Save changes remains available; queue navigation and Save & next are blocked. Review the queue."/>
  {/if}
  {#if queued&&!queue}
    <Notice kind="conflict" message="Saved queue could not be verified. Save changes remains available; queue navigation and Save & next are blocked. Refresh the queue before advancing."/>
  {/if}
  {#if queued&&queue&&profile!==queue.profile}
    <Notice kind="partial" message={`Editing profile ${profileName(profile)}; saved queue uses ${profileName(queue.profile)}. Save changes remains available; select ${profileName(queue.profile)} to enable Save & next.`}/>
  {/if}
  {#if loadNotice}<Notice kind="partial" message={loadNotice} dismiss={dismissLoadNotice}/>{/if}
  {#if queueFailure}
    <Notice kind={queueFailure.message.startsWith('Scene saved and verified')?'conflict':'error'} message={queueFailure.message}/>
    {#if queueFailure.retry}<button disabled={busy} onclick={retryAdvance}>Retry advance</button>{/if}
    <a href="#queue">View queue</a>
  {/if}
  {#if stale}
    {#if changedProfile}
      <Notice kind="conflict" message="The profile changed. Migrating keeps all answers and returns to the first question. Review them before saving."/>
      <button disabled={busy} onclick={()=>run(()=>startEdit(true))}>Migrate draft</button>
    {:else}
      <Notice kind="conflict" message="Scene, file or profile changed, or the draft is invalid. The recovery copy is preserved. Export it before starting over."/>
    {/if}
    <button onclick={()=>exportDraft(row.id)}>Export draft</button>
  {/if}
  {#if recovered}<Notice kind="success" message="Draft resumed in this tab." dismiss={()=>recovered=false}/>{/if}
  {#if uncached}<Notice kind="partial" message="Latest edits could not be cached. Correct invalid fields or keep this tab open."/>{/if}
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if success}<Notice kind="success" message="Scene saved and verified."/>{/if}
  {#if !proposal && identityConflicts.length}
    <Notice kind="conflict" message={identityConflicts.join('. ')+'. Open Characters or Relationships to inspect the affected records.'}/>
  {/if}
  {#if busy}<Notice kind="loading" message="Working…"/>{/if}
  <fieldset disabled={busy}>
    {#if proposal}
      <h2 tabindex="-1" bind:this={reviewHeading}>Review scene changes</h2>
      {#if mode && plan}
        <p>{plan.progress.reviewed} of {plan.progress.total} reviewed · {profile}</p>
        {#each plan.complete.filter(s=>s.hidden && s.answer) as item}
          <Notice kind="partial" message={'Hidden answer retained · '+item.id+' · '+item.label+' · '+answerLabel(item.answer)}/>
        {/each}
      {/if}
      <Review changes={proposal.changes}/>
      {#each [...proposal.tags.add,...proposal.tags.remove,...proposal.tags.retain].filter(id=>!proposal?.optional.includes(id)) as id}
        {@const owners=proposal.ownership.filter(o=>o.kind==='tag' && o.nativeId===id)}
        {@const tagName=proposal.tagDetails[id]?.name??row.tags.find(t=>t.id===id)?.name??('Tag #'+id)}
        <p>{proposal.tags.add.includes(id)?'Add':proposal.tags.remove.includes(id)?'Remove':'Keep'} · {tagName} #{id}
          · {owners.map(o=>o.source+(o.localId?' '+o.localId.slice(0,8):'')).join(', ')||'No owners'}</p>
      {/each}
      {#if proposal.optional.length}
        <section aria-label="Final native tag links">
          <h3>Final native tag links</h3>
          {#each proposal.optional as id (id)}
            {@const detail=proposal.tagDetails[id]}
            {@const tagName=detail?.name??row.tags.find(t=>t.id===id)?.name??('Tag #'+id)}
            <div class="link-change">
              <p><span class="review-tag-art"><Picture src={detail?.native??image(detail?.key)} fallback={{kind:'tag',id}}/></span>
                {tagChoices[id]==='remove'?'Remove':tagChoices[id]==='external'?'Keep':'Decision required'} · {tagName} #{id}</p>
            <div class="link-choice" role="radiogroup" aria-label={'Native tag link for '+tagName+' #'+id}>
              <label class="keep"><input type="radio" name={'tag-link-'+id} checked={tagChoices[id]==='external'}
                onchange={()=>chooseLink('tag',id,'external')}/>Keep native scene tag</label>
              <label class="remove"><input type="radio" name={'tag-link-'+id} checked={tagChoices[id]==='remove'}
                onchange={()=>chooseLink('tag',id,'remove')}/>Remove native scene tag</label>
            </div>
            </div>
          {/each}
        </section>
      {/if}
      {#each proposal.resolutions as link (link.kind+link.nativeId)}
        {@const label=link.kind==='tag'?proposal.tagDetails[link.nativeId]?.name:people.find(p=>p.id===link.nativeId)?.name}
        {@const chosen=link.kind==='tag'?tagChoices[link.nativeId]:performerChoices[link.nativeId]}
        <div class="link-change">
          <p>Externally removed {link.kind} · {label??'#'+link.nativeId}</p>
          <label><input type="checkbox" checked={chosen===link.action}
            onchange={event=>{
              if(event.currentTarget.checked)chooseLink(link.kind,link.nativeId,link.action)
              else {
                if(link.kind==='tag')delete tagChoices[link.nativeId]
                else delete performerChoices[link.nativeId]
                void review(true)
              }
            }}/>{link.action==='restore'?'Restore required native link':'Accept external removal'}</label>
        </div>
      {/each}
      {#each proposal.optionalPerformers??[] as id}
        {@const person=people.find(p=>p.id===id)??row.performers.find(p=>p.id===id)}
        <div class="link-change">
          <p>Native performer link without an SMX character · {person?.name??('Performer #'+id)} #{id}
            · {performerChoices[id]==='remove'?'Remove':'Keep as external'}</p>
          <div class="link-choice" role="radiogroup" aria-label={'Native performer link for '+(person?.name??id)+' #'+id}>
            <label class="remove"><input type="radio" name={'performer-link-'+id} checked={performerChoices[id]==='remove'}
              onchange={()=>chooseLink('performer',id,'remove')}/>Remove last native link</label>
            <label class="keep"><input type="radio" name={'performer-link-'+id} checked={performerChoices[id]==='external'}
              onchange={()=>chooseLink('performer',id,'external')}/>Keep as external</label>
          </div>
        </div>
      {/each}
      {#if unresolvedChoices>0}
        <Notice kind="conflict" message={'Choose how to handle '+unresolvedChoices+' affected native link'+(unresolvedChoices===1?'':'s')+' before saving.'}/>
      {/if}
      <p>Performers retained · {proposal.performers.retain.map(id=>row.performers.find(p=>p.id===id)?.name??id).join(', ')||'None'}</p>
      {#each proposal.performers.add as id}
        <p>Link performer · {people.find(p=>p.id===id)?.name} (#{id})</p>
      {/each}
      {#if proposal.initialize}<p>Initialize the SMX instance registry for this library.</p>{/if}
      {#if proposal.frames}<p>Store {proposal.frames} new frame references. The scene thumbnail stays unchanged.</p>{/if}
      <p>Keep this scene open in only one editing tab. Stash cannot lock out concurrent edits.</p>
      <div class="actions">
        <button onclick={()=>{proposal=undefined;clearLinkChoices();if(mode) navigate(previous)}}>Back to editing</button>
        <button data-primary disabled={unresolvedChoices>0} onclick={()=>save()}>Save changes</button>
        {#if queued}<button data-primary disabled={unresolvedChoices>0||!queueAligned||!queue||profile!==queue.profile} onclick={()=>save(true)}>Save & next</button>{/if}
      </div>
    {:else}
      {#if session && mode}
        <h2 class="sr-title" tabindex="-1" bind:this={workflowHeading}>{guided?'Guided tagging':'Free-form editing'}</h2>
        <div class="actions">
          <button aria-pressed={guided} onclick={()=>navigate('guided')}>Guided</button>
          <button aria-pressed={!guided} onclick={()=>{if(guided){chosen=step?.kind==='song-usages'?'Soundtrack':step?.kind==='relationship-editor'?'Relationships':step?.kind==='roster'||step?.entity.type==='character'||step?.entity.type==='appearance'?'Characters':'Overview';}navigate('edit')}}>Free-form</button>
          <button disabled={uncached} onclick={()=>{guard(false);location.hash='#guided-tagger'}}>Pause</button>
          <span class="action-divider"></span><button onclick={()=>cancel.show()}>Cancel edits</button><button data-primary onclick={()=>review()}>Review changes</button>
          <small>Unsaved draft</small>
        </div>
      {/if}
      {#if !guided}
      <div class="tabs">
        <button aria-pressed={panel==='Overview'} onclick={()=>chosen='Overview'}>Overview</button>
        <button aria-pressed={panel==='Characters'} onclick={()=>{chosen='Characters';characterEditorOpen=false}}>Characters ({counts})</button>
        <button aria-pressed={panel==='Relationships'} onclick={()=>chosen='Relationships'}>Relationships</button>
        <button aria-pressed={panel==='Soundtrack'} onclick={()=>chosen='Soundtrack'}>Soundtrack</button>
      </div>
      {/if}
      {#if stored===undefined}
        <Notice kind="error" message="Unsupported scene document or file mismatch. Editing is disabled."/>
      {/if}
      {#each missing as character (character.id)}
        {@const id=character.performerId!}
        {@const name=characterName(character,availablePeople)}
        <section class="repair" aria-label={'Repair '+name}>
          <Notice kind="missing" message={deleted.includes(id)?
            'Performer #'+id+' no longer exists. Choose another performer or return the occurrence to unidentified.':
            'Missing performer link for '+name+' (#'+id+').'}/>
          <div class="actions">
            {#if !deleted.includes(id)}
              <button disabled={!primary} onclick={()=>relink(id)}>Re-link performer</button>
            {/if}
            <button disabled={!primary} onclick={()=>characterAction(view=>view.identify(character.id))}>Choose replacement</button>
            <button disabled={!primary} onclick={()=>characterAction(view=>view.ask('character',character.id))}>Remove character</button>
          </div>
        </section>
      {/each}
      {#each restore as id}
        {#if document?.characters.some(c=>c.performerId===id)}
          <p>Re-link staged · {people.find(p=>p.id===id)?.name} (#{id})</p>
        {/if}
      {/each}
      {#if session && !mode}
        <div class="actions">
          <button onclick={()=>cancel.show()}>Cancel edits</button>
          <button data-primary onclick={()=>review()}>Review changes</button>
          {#if !mode}<button onclick={()=>navigate('guided')}>Guided</button>{/if}
          <small>Unsaved draft</small>
        </div>
      {/if}
      {#if session && plan?.result}
        {#each plan.result.diagnostics as diagnostic (diagnostic.id)}
          <Notice kind={diagnostic.severity==='hard'?'error':'partial'} message={diagnosticText(diagnostic,configuration,categories)}/>
        {/each}
        {#each plan.result.proposals as proposal}
          {@const tagKey='tagKey' in proposal.action?proposal.action.tagKey:''}
          {@const categoryId='categoryId' in proposal.action?proposal.action.categoryId:''}
          <p>Suggestion · {proposal.action.type} · {categoryId ? categories.find(c=>c.id===categoryId)?.label??categoryId : session.context.definitions.definitions.find(d=>d.key===tagKey)?.displayName??tagKey} · {proposal.entity.type} {proposal.entity.id}</p>
        {/each}
      {/if}
      {#if session && plan && guided}
        <Guidance {session} {plan} {categories} bind:profile bind:cursor {guided} review={()=>review()}>
          {#snippet soundtrack(navigation)}
            <Soundtrack doc={document} {session} question questionId={step?.id} {navigation} nativeTags={row.tags} duration={row.files[0]?.duration} {position} {timingSelection}/>
          {/snippet}
        </Guidance>
      {/if}
      {#if guided && !session}
        {#if !primary}<p>Select the primary file to begin tagging.</p>{/if}
      {:else if guided && session && step?.kind!=='relationship-editor' && (step?.entity.type==='appearance'||step?.entity.type==='character')}
        <details><summary>Edit identity, appearance and references</summary><Characters bind:doc={session.draft} bind:people bind:uploads context={session.context} merged={finishMerge} editing propertiesOnly selectedOnly bind:selected={selectedCharacter} bind:selectedLook={selectedAppearance} {video} {position} {timingSelection} working={value=>busy=value}/></details>
      {:else if !guided && panel==='Soundtrack'}
        <Soundtrack doc={document} {session} questionId={configuration.questions.find(q=>q.kind==='song-usages')?.id} nativeTags={row.tags} duration={row.files[0]?.duration} {position} {timingSelection} edit={primary?()=>{chosen='Soundtrack';navigate('edit')}:undefined}/>
      {:else if guided ? step?.kind==='relationship-editor' : panel==='Relationships'}
        {#key panel+(session?'edit':'view')}
          <Facts {row} {session} {categories} {uploads} eligible={guided?step?.relationshipOptions:undefined} contextEntity={guided?step?.entity:undefined} people={availablePeople} {position} {timingSelection} focusId={selectedFact??focusId}
            open={primary? id=>run(async()=>{
              await startEdit()
              selectedFact=id
              chosen='Relationships'
            }):undefined}/>
        {/key}
      {:else if guided ? step?.id==='scene' : panel==='Overview'}
        {#if session}
          <Field label="Title" bind:value={session.metadata.title}/>
          <SceneTags tags={row.tags} doc={session.draft} bind:edits={tagEdits} load={session.tagOptions}/>
          <div bind:this={urlList}>
            <div class="actions"><strong>URLs</strong><button onclick={addUrl}>Add URL</button></div>
            {#each session.metadata.urls as url,i}
              <div class="url">
                <input aria-label={'URL '+(i+1)} type="url" placeholder="https://…" bind:value={session.metadata.urls[i]}/>
                <button aria-label={'Remove URL '+(i+1)} onclick={()=>session?.metadata.urls.splice(i,1)}>Remove</button>
              </div>
            {/each}
          </div>
          <div class="pair">
            <label>Date<input type="date" value={session.metadata.date??''}
              oninput={e=>session!.metadata.date=e.currentTarget.value||null}/></label>
            <label>Rating (1–100)<input type="number" min="1" max="100" value={session.metadata.rating100??''}
              oninput={e=>session!.metadata.rating100=e.currentTarget.value?e.currentTarget.valueAsNumber:null}/></label>
            <div><Field label="Director" bind:value={session.metadata.director}/></div>
            <div><Field label="Code" bind:value={session.metadata.code}/></div>
          </div>
          <label>Description<textarea rows="4" bind:value={session.metadata.details}></textarea></label>
          <label><input type="checkbox" bind:checked={session.metadata.organized}/> Organized</label>
        {:else}
          <p>{row.organized?'Organized':'Not organized'} · {row.rating100===null?'Unrated':row.rating100+'/100'}</p>
          {#if row.urls.length}
            <h3>URLs</h3>
            {#each row.urls as url}
              <p>{#if safeSceneUrl(url)}<a href={url} target="_blank" rel="noopener noreferrer">{url}</a>{:else}Unsupported URL{/if}</p>
            {/each}
          {/if}
          {#if row.director}<p>Director · {row.director}</p>{/if}
          {#if row.code}<p>Code · {row.code}</p>{/if}
          {#if row.details}<p>{row.details}</p>{/if}
        {/if}
        {#if !guided}
          {#if !session}
            <Roster doc={document} {stored} native={row.performers} people={availablePeople} {uploads} overview
              select={id=>{selectEntity(id);chosen='Characters'}} disabled={!primary||stored===undefined}
              adopt={person=>adopt([person])} adoptAll={()=>adopt(unlinkedPeople)}/>
          {/if}
          <Soundtrack doc={document} {session} summary nativeTags={row.tags} duration={row.files[0]?.duration} {position} {timingSelection}
            edit={primary && stored!==undefined?()=>{chosen='Soundtrack'}:undefined}/>
        {/if}
        <Metadata {row} sceneOnly/>
      {:else if session && (!guided || step?.kind==='roster')}
        <Characters compactLooks={guided} selectedOnly bind:editorOpen={characterEditorOpen} bind:selected={selectedCharacter} bind:selectedLook={selectedAppearance} {position} {timingSelection} bind:this={characters} bind:doc={session.draft} bind:people bind:uploads context={session.context} merged={finishMerge} editing {video} working={value=>busy=value}/>
      {:else if !guided && stored}
        <Characters doc={stored} people={availablePeople} {uploads} bind:selected={selectedCharacter} bind:selectedLook={selectedAppearance} editing={false} {video} working={()=>{}}/>
      {:else if !guided && stored===null}
        <p>No local characters yet. Choose Edit scene to add one.</p>
      {/if}
    {/if}
  </fieldset>
  <footer>
    <small>Revision {document?.revision??0} · {statusSummary||'Not reviewed'}</small>

  </footer>
</div>
  {/snippet}
</TaggingSplit>
<Confirm bind:this={cancelCopy} title="Discard recovery copy?" action="Discard copy" confirm={discardCopy}>
  <p>This will permanently remove the saved draft from this tab.</p>
</Confirm>
<Confirm bind:this={cancel} title="Discard scene edits?" action="Discard edits" confirm={reset}>
  <p>Discard all unsaved changes and captured frames for this scene?</p>
</Confirm>
<style>
  .editor,fieldset {min-width:0}
  .editor {container-type:inline-size}
  @container (max-width:410px) {
    .editor .tabs {display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  fieldset {margin:0;padding:0;border:0}
  .actions {display:flex;flex-wrap:wrap;gap:6px;margin:5px 0;align-items:center}
  .action-divider{width:1px;height:24px;background:var(--line);margin:0 3px}
  .sr-title {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .review-tag-art{display:inline-grid;width:30px;height:30px;vertical-align:middle;position:relative;margin-right:6px}
  .repair {margin:8px 0}
  .edit,.queue-header {display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
  footer {display:flex}
  .tabs,footer {flex-wrap:wrap;align-items:center;gap:4px}
  .tabs {display:flex;border-bottom:1px solid var(--line);margin-bottom:16px}
  .editor .tabs button,.editor .tabs button[aria-pressed]:enabled {
    background:none;border:0;border-bottom:2px solid transparent;border-radius:0;font-weight:600;
    padding:8px 6px;margin-bottom:-1px
  }
  .editor .tabs button[aria-pressed=true]:enabled {border-bottom-color:var(--accent)}
  footer {margin-top:16px;border-top:1px solid var(--line);padding-top:8px;justify-content:space-between}
  @media(max-width:900px){.edit {grid-column:1;grid-row:auto;justify-self:start}}
  .url {display:flex;align-items:center;gap:8px;margin-bottom:8px}
  .url input {margin:0}
  h3 {font-size:14px;margin:12px 0 4px}
  a {color:var(--accent)}
  .pair {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .link-change{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line)}
  .link-change p{margin:0;flex:1 1 220px;color:var(--ink)}
  .link-choice{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
  .link-choice label{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:4px 8px;border:1px solid currentColor;
    border-radius:var(--radius);background:var(--panel);font-size:12px;cursor:pointer;color:var(--sub)}
  .link-choice label.remove{color:var(--danger)}
  .link-choice label.keep{color:var(--success)}
  .link-choice label.remove:has(input:checked){background:color-mix(in srgb,var(--danger) 18%,var(--panel));font-weight:600}
  .link-choice label.keep:has(input:checked){background:color-mix(in srgb,var(--success) 18%,var(--panel));font-weight:600}
  .link-choice input{margin:0;padding:0;min-height:0;width:14px;height:14px;accent-color:currentColor}
  @media(max-width:410px) {.pair {grid-template-columns:minmax(0,1fr)}}
  small {color:var(--sub)}
  label {display:block;margin:6px 0}
  textarea,input:not([type=checkbox]):not([type=radio]) {display:block;width:100%;margin-top:5px}
  p {white-space:pre-wrap;margin:8px 0}
</style>
