<script lang="ts">
  import {onDestroy,onMount,tick,untrack} from 'svelte'
  import {z} from 'zod'
  import {exportSoundtrack,prepareSoundtrackImport} from '../../adapters/stash/soundtrackTransfer'
  import {songs,soundtrackScenes,soundtrackInstance,soundtrackRegistrySchema,
    type SoundtrackEvidence,type SoundtrackSceneIssue,type SoundtrackRow} from '../../adapters/stash/songs'
  import {type Registry,type Song,type Recording,type SongUsage,registrySchema} from '../../core/model'
  import {equal as same} from '../../core/taxonomy'
  import {defaultRecording,filterSongs,linkedScenes,recordingUsageCount,recordingsFor,
    songOrders,sortSongs,soundtrackReferences,unknownUsages} from '../../core/soundtrack'
  import {timingOf} from '../../core/time'
  import {assets,type Upload} from '../../adapters/stash/artwork'
  import {stashTransport} from '../../adapters/stash/taxonomy'
  import {title} from '../../adapters/stash/scenes'
  import {poster} from '../scenes/poster'
  import {songLink,songsRoute} from '../../plugin/routes'
  import Cover from '../shared/Cover.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import {paths} from '../taxonomy/catalog'
  import {ruleLibrary} from '../../adapters/stash/rules'
  import {decodeFile,normalize} from '../taxonomy/upload'
  import Card from '../shared/Card.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Picture from '../taxonomy/Picture.svelte'
  import Notice from '../shared/Notice.svelte'
  import Review from '../shared/Review.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import {usePreferences} from '../preferences'
  import {targets} from '../shared/media'

  let {hash,guard}:{hash:string,guard:(v:boolean)=>void}=$props()
  const prefs=usePreferences()

  const browserSchema=z.object({
    search:z.string().default(''),sort:z.enum(songOrders).default(songOrders[0]),
    list:z.boolean().default(prefs.preferences.values.browse.song.view==='list'),
    size:z.number().min(100).max(300).default(prefs.preferences.values.browse.song.size),
    showArchived:z.boolean().default(false),page:z.int().positive().default(1),
    selected:z.string().default(''),focus:z.string().default(''),y:z.number().default(0)
  })
  const saved=browserSchema.safeParse(history.state?.songBrowser).data
  const route=$derived(songsRoute(hash))
  const depth=$derived.by(()=>{ hash; return historyDepth() })
  function historyDepth(){const n=history.state?.songDepth;return Number.isSafeInteger(n)&&n>0?Number(n):0}

  let search=$state(saved?.search??''),sort=$state<string>(saved?.sort??songOrders[0])
  let list=$state(saved?.list??(prefs.preferences.values.browse.song.view==='list'))
  let size=$state<number>(Math.min(300,Math.max(100,saved?.size??prefs.preferences.values.browse.song.size)))
  let showArchived=$state(saved?.showArchived??false),archiveDraft=$state(saved?.showArchived??false)
  let page=$state(saved?.page??1),selected=$state(saved?.selected??''),focus=$state(saved?.focus??'')
  let lastCriteria=JSON.stringify([saved?.search??'',saved?.sort??songOrders[0],saved?.showArchived??false])

  let catalog=$state<Registry>(),catalogError=$state(''),catalogLoading=$state(false),catalogRetry=$state(0)
  let usage=$state<SoundtrackEvidence>(),usageError=$state(''),usageLoading=$state(false),usageRetry=$state(0)
  let definitions=$state<Awaited<ReturnType<typeof ruleLibrary>>['definitions']>(),
    defError=$state(''),defRetry=$state(0)
  let workspace=$state<Workspace>(),heading=$state<HTMLHeadingElement>(),reviewHeading=$state<HTMLHeadingElement>()
  let root=$state<HTMLElement>(),grid=$state<HTMLDivElement>(),archiveInput=$state<HTMLInputElement>()
  let cancelConfirm:Confirm
  let busy=$state(false),error=$state(''),success=$state(''),keepSuccess=false

  type EditState=
    | {kind:'new-song';songId:string;recordingId:string;returnHash:string;focusAction:string}
    | {kind:'song';songId:string;returnHash:string;focusAction:string}
    | {kind:'recording';songId:string;recordingId:string;returnHash:string;focusAction:string;created:boolean}
    | {kind:'import';returnHash:string;focusAction:string}
  let edit=$state<EditState>(),draft=$state<Registry>()
  let review=$state(false),uploads=$state<Upload[]>([]),importRaw=$state<unknown>()
  let archiveRefs=$state<{row:SoundtrackRow;references:{kind:string;id:string;referenceType?:string;referenceId?:string}[]}[]>([])
  let archiveIncomplete=$state<SoundtrackSceneIssue[]>([]),archiveBlocked=$state(false)

  const controller=new AbortController()
  const rows=$derived(sortSongs(filterSongs(catalog?.songs??[],search,showArchived),sort==='Title Z–A'?'Title Z–A':'Title A–Z'))
  const pages=$derived(Math.max(1,Math.ceil(rows.length/60)))
  const currentPage=$derived(Math.min(page,pages))
  const visible=$derived(rows.slice((currentPage-1)*60,currentPage*60))
  const selectedSong=$derived(rows.find(song=>song.id===selected)??(selected?(visible[0]??rows[0]):undefined))
  const filterCount=$derived(showArchived?1:0)
  const detailSongId=$derived(route.kind==='song'||route.kind==='recording'?route.songId:undefined)
  const detailRecordingId=$derived(route.kind==='recording'?route.recordingId:undefined)
  const currentSong=$derived(detailSongId?catalog?.songs.find(song=>song.id===detailSongId):undefined)
  const songRecordings=$derived(currentSong?recordingsFor(catalog?.recordings??[],currentSong.id):[])
  const requestedRecording=$derived(detailRecordingId&&currentSong?
    songRecordings.find(recording=>recording.id===detailRecordingId):undefined)
  const explicitRecordingMissing=$derived(!!detailRecordingId&&!!currentSong&&!requestedRecording)
  const selectedRecording=$derived(detailRecordingId?requestedRecording:
    currentSong?defaultRecording(songRecordings,currentSong.id):undefined)
  const unknownRows=$derived(usage?unknownUsages(usage.rows):[])
  const unknownGroups=$derived.by(()=>{
    const groups: {row:SoundtrackRow;usages:SongUsage[]}[]=[]
    for(const item of unknownRows){
      let group=groups.find(entry=>entry.row.id===item.row.id)
      if(!group){group={row:item.row,usages:[]};groups.push(group)}
      group.usages.push(item.usage)
    }
    return groups
  })
  const linked=$derived(selectedRecording&&usage?linkedScenes(usage.rows,selectedRecording.id):[])
  const editedSong=$derived.by(()=>{
    const current=edit
    if(!draft||!current||current.kind==='import')return undefined
    return draft.songs.find(song=>song.id===current.songId)
  })
  const editedRecording=$derived.by(()=>{
    const current=edit
    if(!draft||!current||current.kind!=='recording')return undefined
    return draft.recordings.find(recording=>recording.id===current.recordingId)
  })
  const dirty=$derived(!!edit&&!!draft&&(edit.kind==='new-song'||!catalog||!same(draft,catalog)))
  const draftIssues=$derived(draft?validateDraft(draft):[])
  const lines=$derived(draft&&catalog?diffLines(catalog,draft,definitions):[])
  const canReview=$derived(!!draft&&!!edit&&edit.kind!=='import'&&draftIssues.length===0&&lines.length>0)
  let restoreRequest=$state<{focus:string;scroll:number}|undefined>(
    songsRoute(window.location.hash).kind==='collection'?{focus:saved?.focus??'',scroll:saved?.y??0}:undefined)
  let restoring=songsRoute(window.location.hash).kind==='collection'

  function message(value:unknown){return value instanceof Error&&value.name!=='ZodError'?value.message:'Cannot verify catalog data.'}
  function tagName(key:string){return definitions?.find(def=>def.key===key)?.displayName??key}
  function choices(type:'song'|'recording'){
    return (definitions??[]).filter(def=>def.signatures.some(sig=>sig.slots.length===1&&
      sig.slots[0].allowedTypes.includes(type)&&sig.intervalPolicy!=='required'))
  }
  function setTag(target:Song|Recording,key:string,checked:boolean){
    target.tags=checked?[...new Set([...target.tags??[],key])]:(target.tags??[]).filter(tag=>tag!==key)
  }
  const fieldLabels:Record<string,string>={title:'Title',version:'Version',artists:'Artist credits',aliases:'Aliases',
    description:'Description',links:'Links',artwork:'Artwork',release:'Release',rating:'Rating',tags:'Tags',
    archived:'Archive state',musicBrainzId:'MusicBrainz ID',isrc:'ISRC',bpm:'BPM',key:'Musical key'}
  function displayValue(key:string,value:unknown) {
    if(key==='archived') return value?'Archived':'Active'
    if(value===undefined||value===null||value==='') return 'None'
    if(key==='artwork') return 'Cover · '+String(value).slice(4,16)
    if(key==='tags'&&Array.isArray(value)) return value.map(tagName).join(', ')||'None'
    return Array.isArray(value)?value.join(', ')||'None':String(value)
  }
  function validateDraft(value:Registry){
    const problems:string[]=[]
    for(const [index,song] of value.songs.entries()) if(!song.title.trim())
      problems.push(`Song #${index+1} · Title: Title is required.`)
    for(const [index,recording] of value.recordings.entries()) if(!recording.version.trim())
      problems.push(`Recording #${index+1} · Version: Version is required.`)
    const parsed=soundtrackRegistrySchema.safeParse(value)
    if(parsed.success) return [...new Set(problems)]
    for(const issue of parsed.error.issues){
      const [kind,index,field]=issue.path
      if((kind==='songs'||kind==='recordings')&&typeof index==='number'){
        const record=kind==='songs'?value.songs[index]:value.recordings[index]
        const name=record?('title' in record?record.title:record.version).trim():''
        const key=typeof field==='string'?field:''
        if((key==='title'||key==='version')&&!name) continue
        const label=fieldLabels[key]??key
        problems.push(`${kind==='songs'?'Song':'Recording'} ${name||'#'+(index+1)} · ${label||'Record'}: ${issue.message}`)
      } else problems.push(`Catalog: ${issue.message}`)
    }
    return [...new Set(problems)]
  }
  function diffLines(before:Registry,after:Registry,defs:typeof definitions){
    const changes:{label:string;before:string;after:string}[]=[]
    for(const kind of ['songs','recordings'] as const){
      for(const record of after[kind]){
        const prior=before[kind].find(row=>row.id===record.id)
        const isSong=kind==='songs'
        const rawName=isSong?(record as Song).title:(record as Recording).version
        const name=rawName?.trim()||'Untitled '+(isSong?'song':'recording')
        const prefix=(isSong?'Song':'Recording')+' · '+name
        if(!prior){
          changes.push({label:prefix,before:'New',after:isSong?'Create song':'Create recording'})
          for(const [key,label] of Object.entries(fieldLabels)){
            const value=(record as Record<string,unknown>)[key]
            if(value===undefined||value===null||value===''||(Array.isArray(value)&&!value.length))continue
            if(key==='archived'&&!value)continue
            changes.push({label:prefix+' · '+label,before:'None',after:displayValue(key,value)})
          }
          continue
        }
        for(const [key,label] of Object.entries(fieldLabels)){
          const a=(prior as Record<string,unknown>)[key],b=(record as Record<string,unknown>)[key]
          if(JSON.stringify(a)!==JSON.stringify(b))
            changes.push({label:prefix+' · '+label,before:displayValue(key,a),after:displayValue(key,b)})
        }
      }
    }
    return changes
  }
  function readBrowser(){return browserSchema.safeParse(history.state?.songBrowser).data}
  function browserSnapshot(focusId=focus){
    return {search,sort,list,size,showArchived,page:Math.min(page,pages),selected,focus:focusId,y:window.scrollY}
  }
  function persistBrowser(focusId=focus){
    if(route.kind!=='collection'||location.hash!==hash||!catalog)return
    history.replaceState({...history.state,songBrowser:browserSnapshot(focusId)},'')
  }
  function applyBrowser(value:z.infer<typeof browserSchema>){
    search=value.search;sort=value.sort;list=value.list;size=value.size
    showArchived=value.showArchived;archiveDraft=value.showArchived;page=value.page
    selected=value.selected;focus=value.focus
    lastCriteria=JSON.stringify([value.search,value.sort,value.showArchived])
  }
  function focusCard(id:string){
    if(!grid)return
    for(const host of grid.querySelectorAll<HTMLElement>('[data-song]'))
      if(host.dataset.song===id) return host.querySelector<HTMLElement>('a.item')
    return null
  }
  async function restoreCollectionView(request:{focus:string;scroll:number}){
    try {
      await tick();await tick();await new Promise(resolve=>setTimeout(resolve,0))
      if(route.kind!=='collection'||location.hash!==hash)return
      const target=request.focus?focusCard(request.focus):null
      ;(target??heading)?.focus({preventScroll:true})
      window.scrollTo(0,request.scroll)
    } finally {
      restoring=false
      if(route.kind==='collection'&&location.hash===hash)persistBrowser()
    }
  }
  function clearEditState(){
    edit=undefined;draft=undefined;review=false;uploads=[];importRaw=undefined
    archiveRefs=[];archiveIncomplete=[];archiveBlocked=false
  }
  function cancelEdit(){
    if(!edit)return
    if(dirty) cancelConfirm.show()
    else discardEdit()
  }
  async function discardEdit(){
    const origin=edit?.focusAction
    clearEditState();error='';success='';guard(false)
    await tick()
    if(origin) root?.querySelector<HTMLElement>(`[data-action="${origin}"]`)?.focus()
  }
  function startEdit(next:EditState,registry:Registry){
    error='';success='';archiveRefs=[];archiveIncomplete=[];archiveBlocked=false
    draft=registry;edit=next;review=false;uploads=[];importRaw=undefined
  }
  function addSong(){
    if(!catalog)return
    const next=structuredClone($state.snapshot(catalog))
    const songId=crypto.randomUUID(),recordingId=crypto.randomUUID()
    next.songs.push({id:songId,title:'',artists:[]})
    next.recordings.push({id:recordingId,songId,version:'Original'})
    startEdit({kind:'new-song',songId,recordingId,returnHash:'#songs',focusAction:'add-song'},next)
  }
  function editSong(song:Song){
    if(!catalog)return
    startEdit({kind:'song',songId:song.id,returnHash:hash,focusAction:'edit-song'},
      structuredClone($state.snapshot(catalog)))
  }
  function addRecording(song:Song){
    if(!catalog)return
    const next=structuredClone($state.snapshot(catalog))
    const recordingId=crypto.randomUUID()
    next.recordings.push({id:recordingId,songId:song.id,version:'New recording'})
    startEdit({kind:'recording',songId:song.id,recordingId,returnHash:songLink(song.id,recordingId),
      focusAction:'add-recording',created:true},next)
  }
  function editRecording(song:Song,recording:Recording){
    if(!catalog)return
    startEdit({kind:'recording',songId:song.id,recordingId:recording.id,
      returnHash:songLink(song.id,recording.id),
      focusAction:'edit-recording',created:false},structuredClone($state.snapshot(catalog)))
  }
  function openSong(id:string,event?:MouseEvent){
    if(event){
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return
      event.preventDefault()
    }
    if(route.kind==='collection'){
      selected=id;focus=id;persistBrowser(id)
    }
    const target=songLink(id)
    const targetDepth=route.kind==='collection'?1:historyDepth()?historyDepth()+1:0
    history.pushState({songDepth:targetDepth},'',target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function openRecording(songId:string,recordingId:string,event?:MouseEvent){
    if(event){
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return
      event.preventDefault()
    }
    const target=songLink(songId,recordingId)
    const targetDepth=historyDepth()?historyDepth()+1:0
    history.pushState({songDepth:targetDepth},'',target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function recordingMeta(recording:Recording){
    return [recording.archived?'Archived':null,recording.bpm?`${recording.bpm} BPM`:null,
      recording.key??null].filter(Boolean).join(' · ')
  }
  function songMeta(song:Song){
    const count=recordingsFor(catalog?.recordings??[],song.id).length
    return [song.archived?'Archived':null,song.artists.join(', ')||'Artist not recorded',
      `${count} ${count===1?'recording':'recordings'}`].filter(Boolean).join(' · ')
  }
  function timingText(usage:SongUsage){
    return usage.intervals.map(range=>`${range.start}–${range.end} s`).join(', ')||
      (timingOf(usage)==='whole-file'?'Whole file':'Timing unknown')
  }
  async function turn(next:number){
    page=next
    await tick()
    const first=visible[0]
    if(first)focusCard(first.id)?.focus({preventScroll:true})
  }
  function clearAll(){
    search='';showArchived=false;archiveDraft=false;page=1;selected=''
  }
  function eventMessage(error:unknown){return message(error)}

  onMount(()=>{
    const scroll=()=>{if(route.kind==='collection'&&location.hash===hash&&catalog)persistBrowser()}
    window.addEventListener('scroll',scroll,{passive:true})
    return ()=>window.removeEventListener('scroll',scroll)
  })
  onDestroy(()=>{controller.abort();guard(false)})
  $effect(()=>{
    const current=hash
    if(current===seenHash)return
    seenHash=current
    const nextRoute=route
    untrack(()=>{
      if(edit){clearEditState();guard(false)}
      if(!keepSuccess)success=''
      keepSuccess=false
      error='';archiveRefs=[];archiveIncomplete=[];archiveBlocked=false
      if(nextRoute.kind==='collection'){
        const state=readBrowser()
        if(state)applyBrowser(state)
        restoring=true
        restoreRequest={focus:state?.focus??'',scroll:state?.y??0}
      } else if(nextRoute.kind!=='invalid'){
        restoring=false
        void tick().then(()=>{if(location.hash===hash)window.scrollTo(0,0)})
      }
    })
  })
  let seenHash=window.location.hash

  $effect(()=>{guard(dirty)})
  $effect(()=>{
    const kind=route.kind,retry=catalogRetry
    if(kind==='invalid'||catalog)return
    const request=new AbortController()
    catalogError='';catalogLoading=true
    songs(request.signal).then(value=>{if(!request.signal.aborted)catalog=value})
      .catch(e=>{if(!request.signal.aborted)catalogError=message(e)})
      .finally(()=>{if(!request.signal.aborted)catalogLoading=false})
    return ()=>request.abort()
  })
  $effect(()=>{
    const need=route.kind==='song'||route.kind==='recording'||!!edit,retry=defRetry
    if(!need||definitions)return
    const request=new AbortController()
    defError=''
    ruleLibrary(paths,request.signal).then(value=>{if(!request.signal.aborted)definitions=value.definitions})
      .catch(e=>{if(!request.signal.aborted)defError=message(e)})
    return ()=>request.abort()
  })
  $effect(()=>{
    const kind=route.kind,retry=usageRetry
    if(kind!=='song'&&kind!=='recording'&&kind!=='unknown')return
    if(usage)return
    if(!catalog&&!catalogError)return
    const request=new AbortController()
    usageLoading=true;usageError=''
    ;(async()=>{
      try {
        const instanceId=await soundtrackInstance(request.signal)
        if(request.signal.aborted)return
        const evidence=await soundtrackScenes(request.signal,{instanceId,registry:catalog})
        if(!request.signal.aborted)usage=evidence
      } catch(e) {
        if(!request.signal.aborted)usageError=eventMessage(e)
      } finally {
        if(!request.signal.aborted)usageLoading=false
      }
    })()
    return ()=>{request.abort();if(!usage)usageLoading=false}
  })
  $effect(()=>{
    const key=JSON.stringify([search,sort,showArchived])
    if(key===lastCriteria)return
    lastCriteria=key
    page=1
  })
  $effect(()=>{
    const state={search,sort,list,size,showArchived,page:currentPage,selected,focus}
    if(restoring||seenHash!==hash||route.kind!=='collection'||location.hash!==hash||!catalog)return
    untrack(()=>history.replaceState({...history.state,songBrowser:{...state,y:window.scrollY}},''))
  })
  $effect(()=>{
    const request=restoreRequest
    if(!request||route.kind!=='collection'||!catalog)return
    untrack(()=>{restoreRequest=undefined})
    void restoreCollectionView(request)
  })

  function retryCatalog(){catalogError='';catalogRetry++}
  function retryUsage(){usage=undefined;usageError='';usageLoading=false;usageRetry++}
  function retryDefinitions(){defError='';defRetry++}
  function startReview(){
    if(!canReview)return
    review=true
    void tick().then(()=>reviewHeading?.focus())
  }
  async function download(){
    if(!catalog)return
    busy=true;error='';success=''
    try {
      const data=await exportSoundtrack($state.snapshot(catalog),controller.signal)
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
      const anchor=document.createElement('a');anchor.href=url;anchor.download='smx-soundtrack.json';anchor.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    } catch(e) {error=message(e)}
    finally {busy=false}
  }
  async function readArchive(file:File){
    if(!catalog)return
    busy=true;error='';success=''
    try {
      if(file.size>32*1024*1024)throw Error('Choose a soundtrack archive up to 32 MiB.')
      const raw=JSON.parse(await file.text())
      const plan=await prepareSoundtrackImport(raw,$state.snapshot(catalog),controller.signal)
      startEdit({kind:'import',returnHash:hash,focusAction:'import'},plan.registry)
      uploads=plan.artwork;importRaw=raw;review=true
    } catch(e) {error=message(e)}
    finally {busy=false}
  }
  async function art(file:File,target:Song|Recording){
    busy=true;error=''
    try {const upload=await normalize(await decodeFile(file));uploads.push(upload);target.artwork=upload.key}
    catch(e) {error=message(e)}
    finally {busy=false}
  }
  function archiveIds(target:Song|Recording){
    const ids=new Set<string>()
    if('title' in target){
      ids.add(target.id)
      for(const recording of draft?.recordings.filter(rec=>rec.songId===target.id)??[])ids.add(recording.id)
    } else ids.add(target.id)
    return ids
  }
  async function stageArchive(target:Song|Recording){
    if(!draft||!catalog)return
    busy=true;error='';archiveRefs=[];archiveIncomplete=[];archiveBlocked=false
    try {
      const instanceId=await soundtrackInstance(controller.signal)
      const evidence=await soundtrackScenes(controller.signal,{instanceId,registry:catalog})
      const references=soundtrackReferences(evidence.rows,archiveIds(target))
      if(evidence.incomplete||references.length){
        archiveIncomplete=evidence.issues
        archiveRefs=references.map(item=>({row:item.row,references:item.references}))
        archiveBlocked=true
        error='Review and reassign all linked usages and other references before archiving.'
        return
      }
      if('title' in target){
        const song=draft.songs.find(row=>row.id===target.id)
        if(song)song.archived=true
        for(const recording of draft.recordings.filter(rec=>rec.songId===target.id))recording.archived=true
      } else {
        const recording=draft.recordings.find(row=>row.id===target.id)
        if(recording)recording.archived=true
      }
    } catch(e) {error=message(e)}
    finally {busy=false}
  }
  function stageRestore(target:Song|Recording){
    if(!draft)return
    archiveRefs=[];archiveIncomplete=[];archiveBlocked=false;error=''
    if('title' in target){
      const song=draft.songs.find(row=>row.id===target.id)
      if(song)song.archived=false
      for(const recording of draft.recordings.filter(rec=>rec.songId===target.id))recording.archived=false
    } else {
      const recording=draft.recordings.find(row=>row.id===target.id)
      if(recording)recording.archived=false
      const parent=draft.songs.find(song=>song.id===target.songId)
      if(parent)parent.archived=false
    }
  }
  function retiringIds(next:Registry,prior:Registry){
    const ids=new Set<string>()
    for(const song of next.songs){
      const old=prior.songs.find(row=>row.id===song.id)
      if(song.archived&&!old?.archived){
        ids.add(song.id)
        for(const recording of next.recordings.filter(rec=>rec.songId===song.id))ids.add(recording.id)
      }
    }
    for(const recording of next.recordings){
      const old=prior.recordings.find(row=>row.id===recording.id)
      if(recording.archived&&!old?.archived)ids.add(recording.id)
    }
    return [...ids]
  }
  async function save(){
    if(!draft||!catalog||!edit||busy)return
    const issues=validateDraft(draft)
    if(issues.length){error=issues[0];return}
    if(edit.kind!=='import'&&!lines.length){error='No catalog changes to save.';return}
    busy=true;error='';archiveRefs=[];archiveIncomplete=[];archiveBlocked=false
    try {
      const kind=edit.kind
      let next:Registry
      let wasImport=false
      if(kind==='import'){
        if(!importRaw)throw Error('Import source is no longer available. Choose the archive again.')
        const fresh=await songs(controller.signal)
        const plan=await prepareSoundtrackImport(importRaw,fresh,controller.signal)
        if(!same(plan.registry,draft)){
          error='Catalog or scene references changed since review. Review the import again.'
          return
        }
        wasImport=true
        next=soundtrackRegistrySchema.parse({...plan.registry,revision:(fresh.revision??0)+1})
      } else {
        next=soundtrackRegistrySchema.parse({...$state.snapshot(draft),revision:(catalog.revision??0)+1})
        const retiring=retiringIds(draft,catalog)
        if(retiring.length){
          const instanceId=await soundtrackInstance(controller.signal)
          const evidence=await soundtrackScenes(controller.signal,{instanceId,registry:catalog})
          const refs=soundtrackReferences(evidence.rows,new Set(retiring))
          if(evidence.incomplete||refs.length){
            archiveIncomplete=evidence.issues
            archiveRefs=refs.map(item=>({row:item.row,references:item.references}))
            archiveBlocked=true
            error='Scene references changed. Reassign all linked usages and other references before archiving.'
            return
          }
        }
      }
      const stored=uploads.filter(upload=>[...next.songs,...next.recordings].some(row=>row.artwork===upload.key))
      for(const upload of stored)await assets(stashTransport(controller.signal)).put(upload)
      const savedCatalog=await songs(controller.signal,next)
      const returnHash=kind==='new-song'?songLink(edit.songId):
        kind==='import'?'#songs':edit.returnHash
      const navigate=returnHash!==location.hash
      const savedMessage=wasImport?'Catalog imported and verified.':'Catalog saved and verified.'
      clearEditState();guard(false)
      catalog=savedCatalog
      if(wasImport){usage=undefined;usageError='';usageLoading=false;usageRetry++}
      if(navigate){
        keepSuccess=true
        const targetDepth=route.kind==='collection'?1:historyDepth()?historyDepth()+1:0
        history.pushState({songDepth:targetDepth},'',returnHash)
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      }
      success=savedMessage
      if(!navigate){await tick();heading?.focus()}
    } catch(e) {error=message(e)}
    finally {busy=false}
  }
</script>

{#snippet tagEditor(target:Song|Recording,type:'song'|'recording')}
  <details class="tags smx-disclosure"><summary>{type==='song'?'Song tags':'Recording tags'} ({target.tags?.length??0})</summary>
    {#if defError}<Notice kind="partial" message={defError} retry={retryDefinitions}/>{/if}
    {#each choices(type) as def (def.key)}
      <label class="check"><input type="checkbox" checked={target.tags?.includes(def.key)} onchange={e=>setTag(target,def.key,e.currentTarget.checked)}/>{def.displayName}</label>
    {:else}<p>{definitions?'No compatible tag definitions. Configure signatures in All Tags.':'Tag definitions unavailable.'}</p>{/each}
    {#each target.tags?.filter(key=>!choices(type).some(def=>def.key===key))??[] as key (key)}
      <label class="check"><input type="checkbox" checked onchange={()=>setTag(target,key,false)}/>Unavailable tag · {tagName(key)}</label>
    {/each}
  </details>
{/snippet}

{#snippet blockers()}
  {#if archiveRefs.length}
    <section class="archive-blockers" aria-label="Linked references">
      <h3>Linked references to reassign</h3>
      <ul>{#each archiveRefs as item (item.row.id)}
        <li><a href={`#scenes/${item.row.id}/soundtrack`}>{title(item.row)}</a>
          <small>{item.references.map(ref=>({usage:'Usage',assignment:'Assignment',review:'Review'}[ref.kind]??ref.kind)+' '+ref.id.slice(0,8)).join(', ')}</small></li>
      {/each}</ul>
    </section>
  {/if}
  {#if archiveIncomplete.length}
    <Notice kind="partial" message={`Scene evidence is incomplete for ${archiveIncomplete.length} ${archiveIncomplete.length===1?'scene':'scenes'}. Resolve unsupported, mismatched or dangling scene data before archiving.`}/>
    <p class="scene-links">{#each archiveIncomplete as issue (issue.sceneId)}<a href={`#scenes/${issue.sceneId}`}>Scene #{issue.sceneId}</a>{/each}</p>
  {/if}
{/snippet}

<section bind:this={root} class="songs smx-page">
  {#if success}<Notice kind="success" message={success} dismiss={()=>success=''}/>{/if}
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if busy}<Notice kind="loading" message="Working…"/>{/if}

  {#if edit && draft}
    <section class="editor" aria-label="Catalog editor">
      {#if edit.kind==='import'}
        <h2 tabindex="-1" bind:this={reviewHeading}>Review catalog import</h2>
        <p>{draft.songs.length} songs · {draft.recordings.length} recordings · {uploads.length} artwork assets. Existing scene links verified.</p>
        {#if draftIssues.length}<Notice kind="error" message={draftIssues.join(' ')}/>{/if}
        <Review changes={lines}/>
        {#if archiveBlocked}{@render blockers()}{/if}
        <div class="actions smx-actions">
          <button onclick={cancelEdit}>Cancel edits</button>
          <button data-primary disabled={busy||draftIssues.length>0} onclick={save}>Import catalog</button>
        </div>
      {:else if review}
        <h2 tabindex="-1" bind:this={reviewHeading}>Review catalog changes</h2>
        {#if draftIssues.length}<Notice kind="error" message={draftIssues.join(' ')}/>{/if}
        <Review changes={lines}/>
        {#if archiveBlocked}{@render blockers()}{/if}
        <div class="actions smx-actions">
          <button onclick={()=>review=false}>Back to editing</button>
          <button onclick={cancelEdit}>Cancel edits</button>
          <button data-primary disabled={busy||!lines.length||draftIssues.length>0} onclick={save}>Save catalog</button>
        </div>
      {:else if (edit.kind==='new-song'||edit.kind==='song') && editedSong}
        <h2>{edit.kind==='new-song'?'Add song':'Edit song · '+editedSong.title}</h2>
        {#if draftIssues.length}<Notice kind="error" message={draftIssues.join(' ')}/>{/if}
        <fieldset disabled={busy}>
          <label>Song title<input bind:value={editedSong.title}/></label>
          <label>Artist credits (one per line)<textarea value={editedSong.artists.join('\n')} oninput={e=>editedSong.artists=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
          <label>Aliases (one per line)<textarea value={editedSong.aliases?.join('\n')??''} oninput={e=>editedSong.aliases=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
          <label>Description<textarea bind:value={editedSong.description}></textarea></label>
          <label>Links (one per line)<textarea value={editedSong.links?.join('\n')??''} oninput={e=>editedSong.links=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
          <label>Rating (1–100)<input type="number" min="1" max="100" bind:value={editedSong.rating}/></label>
          <label>Release information<input bind:value={editedSong.release}/></label>
          {@render tagEditor(editedSong,'song')}
          <label>Cover image<input type="file" accept="image/*" onchange={e=>{const file=e.currentTarget.files?.[0];if(file)void art(file,editedSong)}}/></label>
          {#if editedSong.artwork}<div class="cover-preview"><Picture src={editedSong.artwork} fallback={{kind:'tag',id:editedSong.id}}/><button onclick={()=>editedSong.artwork=null}>Remove cover</button></div>{/if}
          {#if edit.kind==='song'}
            {#if editedSong.archived}<button onclick={()=>stageRestore(editedSong)}>Restore song</button>
            {:else}<button onclick={()=>stageArchive(editedSong)}>Archive song</button>{/if}
          {/if}
          {#if archiveBlocked}{@render blockers()}{/if}
          <div class="actions smx-actions">
            <button onclick={cancelEdit}>Cancel edits</button>
            <button data-primary disabled={!canReview} onclick={startReview}>Review changes</button>
          </div>
        </fieldset>
      {:else if edit.kind==='recording' && editedRecording && editedSong}
        <h2>{edit.created?'Add recording':'Edit recording'} · {editedRecording.version||editedSong.title}</h2>
        {#if draftIssues.length}<Notice kind="error" message={draftIssues.join(' ')}/>{/if}
        <fieldset disabled={busy}>
          <label>Version<input bind:value={editedRecording.version}/></label>
          <label>Artist credits (one per line)<textarea value={editedRecording.artists?.join('\n')??''} oninput={e=>editedRecording.artists=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
          <div class="pair">
            <label>BPM<input type="number" min="1" bind:value={editedRecording.bpm}/></label>
            <label>Musical key<input bind:value={editedRecording.key}/></label>
          </div>
          <label>ISRC<input bind:value={editedRecording.isrc}/></label>
          <label>MusicBrainz recording ID<input value={editedRecording.musicBrainzId??''} oninput={e=>editedRecording.musicBrainzId=e.currentTarget.value||undefined}/></label>
          <label>Release<input bind:value={editedRecording.release}/></label>
          {@render tagEditor(editedRecording,'recording')}
          <label>Recording cover<input type="file" accept="image/*" onchange={e=>{const file=e.currentTarget.files?.[0];if(file)void art(file,editedRecording)}}/></label>
          {#if editedRecording.artwork}<div class="cover-preview"><Picture src={editedRecording.artwork} fallback={{kind:'tag',id:editedRecording.id}}/><button onclick={()=>editedRecording.artwork=null}>Remove cover</button></div>{/if}
          {#if !edit.created}
            {#if editedRecording.archived}<button onclick={()=>stageRestore(editedRecording)}>Restore recording</button>
            {:else}<button onclick={()=>stageArchive(editedRecording)}>Archive recording</button>{/if}
          {/if}
          {#if archiveBlocked}{@render blockers()}{/if}
          <div class="actions smx-actions">
            <button onclick={cancelEdit}>Cancel edits</button>
            <button data-primary disabled={!canReview} onclick={startReview}>Review changes</button>
          </div>
        </fieldset>
      {/if}
    </section>
  {:else if route.kind==='invalid'}
    <Breadcrumbs ancestors={[{label:'Songs',href:'#songs'}]} current="Song not found"/>
    <h1>Song not found</h1>
    <Notice kind="missing" message="This song or recording address is invalid."/>
  {:else if route.kind==='unknown'}
    <div class="header smx-page-head"><div class="smx-title-block"><div class="smx-title-row"><h1 class="smx-page-title">Unidentified Songs</h1></div></div>
      <div class="actions smx-actions"><a class="smx-action-link" href="#songs">Songs</a></div></div>
    {#if usageError}<Notice kind="error" message={usageError} retry={retryUsage}/>
    {:else if !usage && !usageLoading}<Notice kind="loading" message="Reading unidentified song usages…"/>
    {:else if !usage}<Notice kind="loading" message="Reading unidentified song usages…"/>
    {:else}
      {#if usage.incomplete}
        <Notice kind="partial" message={`Linked scene evidence is incomplete for ${usage.incomplete} ${usage.incomplete===1?'scene':'scenes'}. Unsupported, mismatched or dangling evidence is not shown as unidentified.`} retry={retryUsage}/>
      {/if}
      {#each unknownGroups as group (group.row.id)}
        <article class="unknown-scene">
          <h2 class="smx-section-title"><a href={`#scenes/${group.row.id}`}>{title(group.row)}</a></h2>
          {#each group.usages as usageRow (usageRow.id)}
            <p data-usage-id={usageRow.id}>{usageRow.label??'Unidentified song'} · {timingText(usageRow)}
              <a href={`#scenes/${group.row.id}/soundtrack`}>Identify usage</a></p>
          {/each}
        </article>
      {:else}<Notice kind="empty" message="No unidentified songs."/>{/each}
    {/if}
  {:else if route.kind==='collection'}
    <div class="header smx-page-head">
      <div class="smx-title-block"><div class="smx-title-row">
        <h1 tabindex="-1" bind:this={heading} class="smx-page-title">Songs</h1>
        {#if catalog}<span class="smx-meta smx-numeric" aria-live="polite">{rows.length} / {catalog.songs.length} {catalog.songs.length===1?'song':'songs'}</span>{/if}
      </div></div>
      <div class="actions smx-actions">
        <a class="smx-button-link" href="#unknown-songs">Unidentified Songs</a>
        {#if catalog&&!edit}
          <button disabled={busy} onclick={()=>download()}>Export catalog</button>
          <button data-action="import" disabled={busy} onclick={()=>archiveInput?.click()}>Import catalog</button>
          <input hidden aria-label="Import catalog" bind:this={archiveInput} type="file" accept=".json,application/json"
            disabled={busy} onchange={e=>{const file=e.currentTarget.files?.[0];if(file)void readArchive(file);e.currentTarget.value=''}}/>
          <button data-action="add-song" data-primary disabled={busy} onclick={addSong}>Add song</button>
        {/if}
      </div>
    </div>
    {#if catalogError}
      <Notice kind={catalogError.startsWith('Permission')?'permission':'error'} message={catalogError} retry={retryCatalog}/>
    {:else if !catalog}
      <Notice kind="loading" message="Loading the song catalog…"/>
    {:else}
      <Workspace bind:this={workspace}>
        {#snippet filters()}
          <p>Active works are shown by default.</p>
          <label class="check"><input type="checkbox" bind:checked={archiveDraft}/> Include archived works</label>
          <div class="actions smx-actions">
            <button data-primary onclick={()=>{showArchived=archiveDraft;page=1;void workspace?.close()}}>Apply filters</button>
            <button onclick={()=>{archiveDraft=false;showArchived=false;page=1}}>Clear</button>
          </div>
        {/snippet}
        {#snippet inspector()}
          {#if selectedSong&&catalog}
            <div class="smx-inspector-art smx-inspector-art--square smx-media-well smx-media-well--square"><Picture src={selectedSong.artwork??undefined} fallback={{kind:'tag',id:selectedSong.id}}/></div>
            <h2 class="smx-section-title">{selectedSong.title}</h2>
            <p class="smx-meta">{selectedSong.artists.join(', ')||'Artist not recorded'}</p>
            <p class="smx-meta">{recordingsFor(catalog.recordings,selectedSong.id).length} {recordingsFor(catalog.recordings,selectedSong.id).length===1?'recording':'recordings'} · {selectedSong.archived?'Archived':'Active'}</p>
            {#if selectedSong.description}<p>{selectedSong.description}</p>{/if}
            <div class="smx-actions"><button data-primary onclick={()=>openSong(selectedSong!.id)}>Open details</button></div>
          {:else}<p class="smx-meta">No song selected.</p>{/if}
        {/snippet}
        <Toolbar label="Songs" bind:search bind:sort sorts={songOrders} bind:list bind:size
          minSize={100} maxSize={300} step={10} count={filterCount}
          filters={()=>workspace?.show('Filters')} inspect={()=>workspace?.show('Inspector')}/>
        {#if filterCount||search}
          <div class="smx-applied" role="group" aria-label="Applied filters and search">
            {#if search}<button onclick={()=>{search='';page=1}}>Search · {search} ×</button>{/if}
            {#if showArchived}<button onclick={()=>{showArchived=false;archiveDraft=false;page=1}}>Archived included ×</button>{/if}
            <button onclick={clearAll}>Clear all</button>
          </div>
        {/if}
        <div class="results" bind:this={grid} role="region" aria-label="Song results"
          onfocusin={event=>{
            const host=(event.target as HTMLElement).closest<HTMLElement>('[data-song]')
            if(host?.dataset.song&&focus!==host.dataset.song)focus=host.dataset.song
          }}>
          <MediaGrid {size} {list}>
            {#each visible as song (song.id)}
              <div data-song={song.id}>
                <Card variant="song" title={song.title} meta={songMeta(song)} href={songLink(song.id)}
                  open={event=>openSong(song.id,event)} select={()=>{selected=song.id;void workspace?.show('Inspector')}}
                  selected={selectedSong?.id===song.id} {list}>
                  {#snippet art()}<Picture src={song.artwork??undefined} fallback={{kind:'tag',id:song.id}}/>{/snippet}
                </Card>
              </div>
            {:else}<Notice kind="empty" message={search||filterCount?'No songs match the current filters.':'No songs in the catalog yet. Add a song to begin.'}/>{/each}
          </MediaGrid>
        </div>
        <div class="smx-pager">
          <button disabled={currentPage<=1} onclick={()=>void turn(currentPage-1)}>Previous</button>
          <span class="smx-meta smx-numeric">Page {currentPage} of {pages}</span>
          <button disabled={currentPage>=pages} onclick={()=>void turn(currentPage+1)}>Next</button>
        </div>
      </Workspace>
    {/if}
  {:else if detailSongId}
    {#if catalogError}
      <Breadcrumbs ancestors={[{label:'Songs',href:'#songs'}]} current="Song detail"/>
      <h1>Song detail</h1>
      <Notice kind={catalogError.startsWith('Permission')?'permission':'error'} message={catalogError} retry={retryCatalog}/>
    {:else if !catalog}
      <Breadcrumbs ancestors={[{label:'Songs',href:'#songs'}]} current="Song detail"/>
      <h1>Loading song…</h1>
      <Notice kind="loading" message="Loading the song catalog…"/>
    {:else if !currentSong}
      <Breadcrumbs ancestors={[{label:'Songs',href:'#songs'}]} current="Song not found"/>
      <h1>Song not found</h1>
      <Notice kind="missing" message="This song no longer exists in the catalog."/>
    {:else if explicitRecordingMissing}
      <Breadcrumbs ancestors={[{label:'Songs',href:'#songs',back:depth?()=>history.go(-depth):false},{label:currentSong.title,href:songLink(currentSong.id)}]} current="Recording not found"/>
      <h1>Recording not found</h1>
      <Notice kind="missing" message="This recording does not belong to this song or no longer exists."/>
      <a href={songLink(currentSong.id)}>Open {currentSong.title}</a>
    {:else}
      <Breadcrumbs ancestors={[{label:'Songs',href:'#songs',back:depth?()=>history.go(-depth):false}]} current={currentSong.title}/>
      {#if defError}<Notice kind="partial" message={'Tag definitions are unavailable: '+defError} retry={retryDefinitions}/>{/if}
      <div class="work">
        <div class="work-art smx-media-well smx-media-well--square"><Picture src={currentSong.artwork??undefined} fallback={{kind:'tag',id:currentSong.id}} alt={'Artwork for '+currentSong.title}/></div>
        <div class="work-copy">
          <div class="smx-page-head">
            <div class="smx-title-block">
              <h1 tabindex="-1" bind:this={heading} class="smx-page-title">{currentSong.title}</h1>
              <p class="credits">{currentSong.artists.join(', ')||'Artist not recorded'}</p>
              <p class="smx-meta">{songRecordings.length} {songRecordings.length===1?'recording':'recordings'}</p>
            </div>
            <div class="smx-actions"><button data-action="edit-song" onclick={()=>editSong(currentSong)}>Edit song</button></div>
          </div>
          {#if currentSong.archived}<Notice kind="partial" message="Archived song"/> {/if}
          {#if currentSong.aliases?.length}<p class="smx-meta"><strong>Aliases</strong> · {currentSong.aliases.join(', ')}</p>{/if}
          {#if currentSong.description}<p class="description">{currentSong.description}</p>{/if}
          {#if currentSong.release}<p class="smx-meta"><strong>Release</strong> · {currentSong.release}</p>{/if}
          {#if currentSong.rating}<p class="smx-meta"><strong>Rating</strong> · {currentSong.rating}/100</p>{/if}
          {#if currentSong.links?.length}
            <ul class="links">{#each currentSong.links as link}<li><a href={link} target="_blank" rel="noopener noreferrer">{link}</a></li>{/each}</ul>
          {/if}
          {#if currentSong.tags?.length}<div class="tag-row">{#each currentSong.tags as key (key)}<TagChip label={tagName(key)}/>{/each}</div>{/if}
        </div>
      </div>

      <section class="recordings" aria-label="Recordings">
        <div class="section-head smx-section-head"><h2 class="smx-section-title">Recordings</h2><button data-action="add-recording" onclick={()=>addRecording(currentSong)}>Add recording</button></div>
        {#if songRecordings.length}
          <MediaGrid size={180}>
            {#each songRecordings as recording (recording.id)}
              <Card variant="tag" title={recording.version} meta={recordingMeta(recording)}
                href={songLink(currentSong.id,recording.id)}
                open={event=>openRecording(currentSong.id,recording.id,event)}
                selected={selectedRecording?.id===recording.id} current={selectedRecording?.id===recording.id}>
                {#snippet art()}<Picture src={recording.artwork??currentSong.artwork??undefined} fallback={{kind:'tag',id:recording.id}}/>{/snippet}
              </Card>
            {/each}
          </MediaGrid>
        {:else}
          <Notice kind="empty" message="No recordings for this song yet."/>
        {/if}
      </section>

      {#if selectedRecording}
        <section class="recording-details" aria-label={`${selectedRecording.version} recording details`}>
          <div class="section-head smx-section-head">
            <h2 class="smx-section-title">{selectedRecording.version} · Recording details</h2>
            <button data-action="edit-recording" onclick={()=>editRecording(currentSong,selectedRecording)}>Edit recording</button>
          </div>
          {#if selectedRecording.archived}<Notice kind="partial" message="Archived recording"/> {/if}
          <dl class="recording-fields">
            <div><dt class="smx-meta">Version</dt><dd>{selectedRecording.version}</dd></div>
            <div><dt class="smx-meta">Artist credits</dt><dd>{selectedRecording.artists?.join(', ')||'Not recorded'}</dd></div>
            <div><dt class="smx-meta">BPM</dt><dd>{selectedRecording.bpm?selectedRecording.bpm+' BPM':'Not recorded'}</dd></div>
            <div><dt class="smx-meta">Musical key</dt><dd>{selectedRecording.key||'Not recorded'}</dd></div>
            <div><dt class="smx-meta">ISRC</dt><dd>{selectedRecording.isrc||'Not recorded'}</dd></div>
            <div><dt class="smx-meta">MusicBrainz recording ID</dt><dd>{selectedRecording.musicBrainzId||'Not recorded'}</dd></div>
            <div><dt class="smx-meta">Release</dt><dd>{selectedRecording.release||'Not recorded'}</dd></div>
            <div><dt class="smx-meta">Artwork</dt><dd>{selectedRecording.artwork?'Custom recording cover':currentSong.artwork?'Work cover':'Generated fallback'}</dd></div>
            <div><dt class="smx-meta">Tags</dt><dd>{selectedRecording.tags?.length?selectedRecording.tags.map(tagName).join(', '):'Not recorded'}</dd></div>
            <div><dt class="smx-meta">Archive state</dt><dd>{selectedRecording.archived?'Archived':'Active'}</dd></div>
          </dl>
        </section>

        <section class="linked-scenes" aria-label="Linked scenes">
          <h2 class="smx-section-title">Linked scenes · {selectedRecording.version}</h2>
          {#if usageError}
            <Notice kind={usageError.startsWith('Permission')?'permission':'error'} message={usageError} retry={retryUsage}/>
          {:else if !usage}
            <Notice kind="loading" message="Reading linked scenes…"/>
          {:else}
            {#if linked.length}
              <MediaGrid size={310}>
                {#each linked as item (item.row.id)}
                  <Card variant="scene" title={title(item.row)}
                    meta={`${recordingUsageCount(item.doc,selectedRecording.id)} ${recordingUsageCount(item.doc,selectedRecording.id)===1?'usage':'usages'}`}
                    href={`#scenes/${item.row.id}/soundtrack`}>
                    {#snippet art()}<img alt="" use:poster={{id:item.row.id,raw:item.row.paths.screenshot}}/>{/snippet}
                  </Card>
                {/each}
              </MediaGrid>
            {:else if usage.incomplete}
              <Notice kind="partial" message={`No verified linked scenes. Linked scene evidence is incomplete for ${usage.incomplete} ${usage.incomplete===1?'scene':'scenes'}.`} retry={retryUsage}/>
            {:else}
              <Notice kind="empty" message="No linked scenes for this recording."/>
            {/if}
            {#if usage.incomplete && linked.length}
              <Notice kind="partial" message={`Linked scene evidence is incomplete for ${usage.incomplete} ${usage.incomplete===1?'scene':'scenes'}; verified matches are shown.`} retry={retryUsage}/>
            {/if}
            {#if usage.incomplete}
              <details class="smx-disclosure"><summary>Scenes needing attention ({usage.incomplete})</summary>
                <p>{#each usage.issues as issue (issue.sceneId)}<a href={`#scenes/${issue.sceneId}`}>Scene #{issue.sceneId}</a>{/each}</p>
              </details>
            {/if}
          {/if}
        </section>
      {/if}
    {/if}
  {/if}
</section>

<Confirm bind:this={cancelConfirm} title="Discard catalog changes?" action="Discard changes" tone="danger" confirm={discardEdit}>
  <p>Discard unsaved song and recording changes? Staged artwork will not be saved.</p>
</Confirm>

<style>
  .songs {overflow-wrap:anywhere}
  .header {margin-bottom:0}
  .header .actions {margin:0}

  .actions {margin:var(--space-2) 0}
  .results {min-width:0}
  .work {display:grid;grid-template-columns:170px minmax(0,1fr);gap:var(--space-4);align-items:start;padding-bottom:var(--space-3);border-bottom:var(--border-width) solid var(--line)}
  .work-art {width:170px;max-width:100%;border:var(--border-width) solid var(--line)}
  .work-copy {display:grid;gap:var(--space-2);min-width:0}
  .work-copy h1 {margin-top:0}
  .work-copy .credits {font-size:var(--text-subhead);line-height:var(--leading-subhead);color:var(--ink);margin:var(--space-1) 0 0}
  .work-copy p {margin:0;color:var(--sub)}
  .work-copy .description {color:var(--ink);white-space:pre-wrap}
  .links {padding-left:18px;margin:0}
  .tag-row {display:flex;gap:var(--space-1);flex-wrap:wrap;margin:0}
  .section-head {margin-top:var(--space-4)}
  .section-head h2 {margin:0}
  .recordings > .section-head, .recording-details > .section-head {margin:0 0 var(--space-2)}
  h2 {margin:var(--space-4) 0 var(--space-2)}
  .recording-details {border-top:var(--border-width) solid var(--line);margin-top:var(--space-4);padding-top:var(--space-3)}
  .recording-fields {display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:var(--space-2) var(--space-4);margin:var(--space-2) 0}
  .recording-fields div {min-width:0}

  .recording-fields dd {margin:0}
  .linked-scenes {border-top:var(--border-width) solid var(--line);margin-top:var(--space-4);padding-top:var(--space-3)}
  .linked-scenes details {margin:var(--space-2) 0;color:var(--sub)}
  .linked-scenes details a,.scene-links a {margin-right:var(--space-2);color:var(--accent)}
  .archive-blockers {border-top:var(--border-width) solid var(--line);margin:var(--space-3) 0;padding-top:var(--space-2)}
  .archive-blockers ul {padding-left:18px}
  .archive-blockers li {margin:4px 0}
  .archive-blockers small {display:block;color:var(--sub)}
  a {color:var(--accent)}

  .editor {max-width:760px}
  fieldset {border:0;padding:0;margin:0;min-width:0;display:grid;gap:8px}
  label {display:grid;gap:var(--space-1);color:var(--sub);min-width:0}
  label.check {display:flex;align-items:center;gap:8px;color:var(--ink)}
  label.check input {width:auto}
  input,textarea {width:100%;min-width:0}
  .pair {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .cover-preview {display:flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:220px}
  .tags {padding-top:var(--space-2)}
  .tags summary {color:var(--accent);min-height:var(--control);display:flex;align-items:center}
  .tags p {color:var(--sub)}
  .unknown-scene {border-top:var(--border-width) solid var(--line);padding:10px 0}
  .unknown-scene h2 {margin:0 0 var(--space-1)}
  .unknown-scene p {margin:4px 0;color:var(--sub)}
  .scene-links {color:var(--sub)}
  @media(max-width:600px) {
    .work {grid-template-columns:minmax(0,1fr)}
    .work-art {width:min(170px,100%)}
    .pair {grid-template-columns:minmax(0,1fr)}
  }
</style>
