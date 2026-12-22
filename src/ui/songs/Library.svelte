<script lang="ts">
  import {onMount,tick} from 'svelte'
  import {z} from 'zod'
  import {exportSoundtrack,prepareSoundtrackImport} from '../../adapters/stash/soundtrackTransfer'
  import {songs,soundtrackScenes} from '../../adapters/stash/songs'
  import {type Registry,type Song,type Recording,registrySchema} from '../../core/model'
  import {assets,type Upload} from '../../adapters/stash/artwork'
  import {stashTransport} from '../../adapters/stash/taxonomy'
  import {title,media} from '../../adapters/stash/scenes'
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
  let {hash,guard}:{hash:string,guard:(v:boolean)=>void}=$props()
  let catalog=$state<Registry>(), usage=$state<Awaited<ReturnType<typeof soundtrackScenes>>>()
  let draft=$state<Registry>(), review=$state(false), busy=$state(false), error=$state('')
  const remembered=z.object({search:z.string(),page:z.int().positive(),list:z.boolean(),size:z.number().min(100).max(300),showArchived:z.boolean(),focus:z.string().optional(),y:z.number().optional()}).safeParse(history.state?.songBrowser).data
  const depth=Number.isSafeInteger(history.state?.songDepth)&&history.state.songDepth>0?Number(history.state.songDepth):0
  let focus=$state(remembered?.focus??'')
  let scroll=$state(remembered?.y??0)
  let grid=$state<HTMLDivElement>()
  let search=$state(remembered?.search??''),page=$state<number>(remembered?.page??1),list=$state<boolean>(remembered?.list??false),size=$state<number>(remembered?.size??180)
  let showArchived=$state<boolean>(remembered?.showArchived??false)
  $effect(()=>{if(hash==='#songs')history.replaceState({...history.state,songBrowser:{search,page,list,size,showArchived,focus,y:scroll}},'')})
  let uploads=$state<Upload[]>([])
  let definitions=$state<Awaited<ReturnType<typeof ruleLibrary>>['definitions']>([])
  const parts=$derived(hash.split('/'))
  const song=$derived(catalog?.songs.find(s=>s.id===parts[1]))
  const recording=$derived(catalog?.recordings.find(r=>r.id===parts[3]&&r.songId===song?.id))
  const unknown=$derived(hash==='#unknown-songs')
  const filtered=$derived((catalog?.songs??[]).filter(s=>(showArchived||!s.archived)&&[s.title,...s.artists,...s.aliases??[]].join(' ').toLowerCase().includes(search.toLowerCase())).sort((a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id)))
  const controller=new AbortController()
  async function load(){
    busy=true;error=''
    try { [catalog,usage]=await Promise.all([songs(controller.signal),soundtrackScenes(controller.signal)]); definitions=(await ruleLibrary(paths,controller.signal)).definitions }
    catch(e){error=(e as Error).message}
    finally{busy=false}
  }
  onMount(()=>{
    void load().then(async()=>{
      if(hash!=='#songs'||!remembered||controller.signal.aborted)return
      await tick()
      const target=Array.from(grid?.querySelectorAll<HTMLAnchorElement>('article a')??[]).find(a=>a.hash===focus)
      target?.focus({preventScroll:true})
      window.scrollTo(0,scroll)
    })
    return ()=>{controller.abort();guard(false)}
  })
  function visit(event:MouseEvent,target:string){
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return
    event.preventDefault()
    if(hash==='#songs') {
      focus=target;scroll=window.scrollY
      history.replaceState({...history.state,songBrowser:{search,page,list,size,showArchived,focus,y:scroll}},'')
    }
    history.pushState({songDepth:hash==='#songs'?1:depth?depth+1:0},'',target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function returnToSongs(event:MouseEvent){
    if(depth&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0){
      event.preventDefault()
      history.go(-depth)
    }
  }
  async function download(){
    if(!catalog) return
    busy=true;error=''
    try{
      const data=await exportSoundtrack($state.snapshot(catalog),controller.signal)
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
      const anchor=document.createElement('a');anchor.href=url;anchor.download='smx-soundtrack.json';anchor.click()
      setTimeout(()=>URL.revokeObjectURL(url),1000)
    }catch(e){error=(e as Error).message}
    finally{busy=false}
  }
  let archiveInput=$state<HTMLInputElement>()
  let importing=$state(false)
  async function readArchive(file:File){
    if(!catalog)return
    busy=true;error=''
    try{
      if(file.size>32*1024*1024)throw Error('Choose a soundtrack archive up to 32 MiB.')
      const plan=await prepareSoundtrackImport(JSON.parse(await file.text()),$state.snapshot(catalog),controller.signal)
      draft=plan.registry;uploads=plan.artwork;importing=true;review=true;guard(true)
    }catch(e){error=(e as Error).message}
    finally{busy=false}
  }
  function start(value?:Song){
    if(!catalog) return
    draft=structuredClone($state.snapshot(catalog))
    if(!value) {
      const id=crypto.randomUUID()
      draft.songs.push({id,title:'',artists:[]})
      draft.recordings.push({id:crypto.randomUUID(),songId:id,version:'Original'})
      editing=id
    } else editing=value.id
    guard(true)
  }
  let editing=$state('')
  const edited=$derived(draft?.songs.find(s=>s.id===editing))
  function cancel(){draft=undefined;review=false;importing=false;uploads=[];guard(false)}
  function refs(id:string){
    return usage?.rows.flatMap(({row,doc})=>doc.songUsages.filter(u=>u.recordingId===id).map(u=>({row,u})))??[]
  }
  async function archive(target:Song|Recording){
    if(!draft) return
    busy=true;error=''
    try {
      usage=await soundtrackScenes(controller.signal)
      const ids='title' in target?draft.recordings.filter(r=>r.songId===target.id).map(r=>r.id):[target.id]
      if(usage.incomplete||ids.some(id=>refs(id).length)||usage.rows.some(({doc})=>
        doc.assignments.some(f=>Object.values(f.slots).flat().some(r=>r.id===target.id&&(r.type==='song'||r.type==='recording')))||
        doc.reviewStates.some(r=>r.entity.id===target.id&&(r.entity.type==='song'||r.entity.type==='recording')))) throw Error('Review and reassign all linked usages and other references before archiving.')
      target.archived=true
      if('title' in target) for(const r of draft.recordings.filter(r=>r.songId===target.id))r.archived=true
    }catch(e){error=(e as Error).message}
    finally{busy=false}
  }
  function addRecording(){draft?.recordings.push({id:crypto.randomUUID(),songId:editing,version:'New version'})}
  async function art(file:File,target:Song|Recording){
    busy=true
    try {const upload=await normalize(await decodeFile(file));uploads.push(upload);target.artwork=upload.key}
    catch(e){error=(e as Error).message}
    finally{busy=false}
  }
  async function save(){
    if(!draft||!catalog) return
    busy=true;error=''
    try {
      const retiring=draft.recordings.filter(r=>r.archived&&!catalog?.recordings.find(v=>v.id===r.id)?.archived)
      if(retiring.length){
        usage=await soundtrackScenes(controller.signal)
        if(usage.incomplete||retiring.some(r=>refs(r.id).length)) throw Error('References changed. Review the affected usages again.')
      }
      const next=registrySchema.parse({...$state.snapshot(draft),revision:(catalog.revision??0)+1})
      for(const upload of uploads.filter(u=>[...next.songs,...next.recordings].some(r=>r.artwork===u.key))) await assets(stashTransport(controller.signal)).put(upload)
      catalog=await songs(controller.signal,next)
      const target=importing?'#songs':'#songs/'+editing
      cancel()
      location.hash=target
    } catch(e){error=(e as Error).message}
    finally{busy=false}
  }
  function choices(type:'song'|'recording'){
    return definitions.filter(d=>d.signatures.some(s=>s.slots.length===1&&s.slots[0].allowedTypes.includes(type)&&s.intervalPolicy!=='required'))
  }
  function setTag(target:Song|Recording,key:string,checked:boolean){
    target.tags=checked?[...new Set([...target.tags??[],key])]:(target.tags??[]).filter(t=>t!==key)
  }
  const fieldLabels:Record<string,string>={title:'Title',version:'Version',artists:'Artist credits',aliases:'Aliases',
    description:'Description',links:'Links',artwork:'Artwork',release:'Release',rating:'Rating',tags:'Tags',
    archived:'Archived',musicBrainzId:'MusicBrainz ID',isrc:'ISRC',bpm:'BPM',key:'Musical key'}
  function displayValue(key:string,value:unknown) {
    if(value===undefined||value===null||value==='') return 'Empty'
    if(key==='artwork') return 'Cover · '+String(value).slice(4,16)
    if(key==='tags'&&Array.isArray(value)) return value.map(key=>definitions.find(d=>d.key===key)?.displayName??key).join(', ')||'None'
    return Array.isArray(value)?value.join(', ')||'None':String(value)
  }
  const lines=$derived(draft&&catalog?(['songs','recordings'] as const).flatMap(kind=>draft![kind].flatMap(record=>{
    const prior=catalog![kind].find(v=>v.id===record.id)
    const name='title' in record?record.title:record.version
    const changes=[]
    if(!prior) changes.push({label:name,before:'New',after:'Create '+('title' in record?'song':'recording')})
    for(const [key,label] of Object.entries(fieldLabels)){
      const before=prior?.[key as keyof typeof prior]
      const after=record[key as keyof typeof record]
      if(JSON.stringify(before)!==JSON.stringify(after))changes.push({label:name+' · '+label,
        before:displayValue(key,before),after:displayValue(key,after)})
    }
    return changes
  })):[])

</script>
{#snippet tagEditor(target:Song|Recording,type:'song'|'recording')}
  <details><summary>{type==='song'?'Song tags':'Recording tags'} ({target.tags?.length??0})</summary>
    {#each choices(type) as def}
      <label class="tag"><input type="checkbox" checked={target.tags?.includes(def.key)} onchange={e=>setTag(target,def.key,e.currentTarget.checked)}/>{def.displayName}</label>
    {:else}<p>No compatible tag definitions. Configure signatures in All Tags.</p>{/each}
    {#each target.tags?.filter(key=>!choices(type).some(d=>d.key===key))??[] as key}<label class="tag"><input type="checkbox" checked onchange={()=>setTag(target,key,false)}/>Unavailable tag · {key}</label>{/each}
  </details>
{/snippet}
<section>
  <div class="header"><h1>{unknown?'Unidentified Songs':song?.title??'Songs'}</h1><div class="actions"><a href="#songs" onclick={returnToSongs}>Songs</a><a href="#unknown-songs">Unidentified Songs</a>{#if catalog&&!draft&&!unknown}<button disabled={busy} onclick={download}>Export catalog</button><button disabled={busy} onclick={()=>archiveInput?.click()}>Import catalog</button><input hidden aria-label="Import catalog" bind:this={archiveInput} type="file" accept=".json,application/json" disabled={busy} onchange={e=>{const f=e.currentTarget.files?.[0];if(f)void readArchive(f);e.currentTarget.value=''}}/><button data-primary onclick={()=>start()}>Add song</button>{/if}</div></div>
  {#if error}<Notice kind="error" message={error} retry={draft?undefined:load}/>{/if}
  {#if busy}<Notice kind="loading" message="Loading soundtrack catalog…"/>{/if}
  {#if draft&&importing}
    <fieldset disabled={busy}><h2>Review catalog import</h2><p>{draft.songs.length} songs · {draft.recordings.length} recordings · {uploads.length} artwork assets. Existing scene links verified.</p>
    <Review changes={lines}/><button onclick={cancel}>Cancel import</button><button data-primary onclick={save}>Import catalog</button></fieldset>
  {:else if draft&&edited}
    <fieldset disabled={busy}>
      {#if review}
        <h2>Review catalog changes</h2><Review changes={lines}/><button onclick={()=>review=false}>Back to editing</button><button data-primary onclick={save}>Save catalog</button>
      {:else}
        <h2>Edit song</h2>
        <label>Song title<input bind:value={edited.title}/></label>
        <label>Artist credits (one per line)<textarea value={edited.artists.join('\n')} onchange={e=>edited.artists=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
        <label>Aliases (one per line)<textarea value={edited.aliases?.join('\n')??''} onchange={e=>edited.aliases=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
        <label>Description<textarea bind:value={edited.description}></textarea></label>
        <label>Links (one per line)<textarea value={edited.links?.join('\n')??''} onchange={e=>edited.links=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
        <label>Rating (1–100)<input type="number" min="1" max="100" bind:value={edited.rating}/></label>
        {@render tagEditor(edited,'song')}
        <label>Release information<input bind:value={edited.release}/></label>
        {#if edited.archived}<button onclick={()=>edited.archived=false}>Restore song</button>{:else}<button onclick={()=>archive(edited)}>Archive song</button>{/if}
        <label>Cover image<input type="file" accept="image/*" onchange={e=>{const f=e.currentTarget.files?.[0];if(f)void art(f,edited)}}/></label>
        {#if edited.artwork}<button onclick={()=>edited.artwork=null}>Remove cover</button>{/if}
        <div class="header"><h2>Recordings</h2><button onclick={addRecording}>Add recording</button></div>
        {#each draft.recordings.filter(r=>r.songId===edited.id) as r (r.id)}
          <article>
            {#if r.archived}<Notice kind="partial" message="Archived recording"/><button onclick={()=>{r.archived=false;edited.archived=false}}>Restore recording</button>{:else}<button onclick={()=>archive(r)}>Archive recording</button>{/if}
            {#each refs(r.id) as {row,u}}<p><a href={'#scenes/'+row.id+'/soundtrack'}>{title(row)}</a> · {u.label??u.id} · {u.intervals.map(t=>t.start+'–'+t.end+' s').join(', ')||'Timing unknown'}</p>{/each}
            <label>Version<input bind:value={r.version}/></label>
            <label>Artist credits<textarea value={r.artists?.join('\n')??''} onchange={e=>r.artists=e.currentTarget.value.split('\n').map(v=>v.trim()).filter(Boolean)}></textarea></label>
            <div class="actions"><label>BPM<input type="number" min="1" bind:value={r.bpm}/></label><label>Musical key<input bind:value={r.key}/></label></div>
            <label>ISRC<input bind:value={r.isrc}/></label>
            <label>MusicBrainz recording ID<input value={r.musicBrainzId??''} oninput={e=>r.musicBrainzId=e.currentTarget.value||undefined}/></label>
            <label>Release<input bind:value={r.release}/></label>
            <label>Recording cover<input type="file" accept="image/*" onchange={e=>{const f=e.currentTarget.files?.[0];if(f)void art(f,r)}}/></label>
            {#if r.artwork}<button onclick={()=>r.artwork=null}>Remove cover</button>{/if}
            {@render tagEditor(r,'recording')}
          </article>
        {/each}
        <button data-primary disabled={!registrySchema.safeParse(draft).success||!lines.length} onclick={()=>review=true}>Review changes</button>
      {/if}
      <button onclick={cancel}>Cancel edits</button>
    </fieldset>
  {:else if unknown}
    {#each usage?.rows.filter(v=>v.doc.songUsages.some(u=>u.identityStatus==='unknown'))??[] as {row,doc}}
      <article><h2><a href={'#scenes/'+row.id}>{title(row)}</a></h2>
        {#each doc.songUsages.filter(u=>u.identityStatus==='unknown') as u}<p>{u.label??'Unidentified song'} · {u.intervals.map(r=>r.start+'–'+r.end+' s').join(', ')||'Timing unknown'} <a href={'#scenes/'+row.id+'/soundtrack'}>Identify usage</a></p>{/each}
      </article>
    {:else}{#if usage}<p>No unidentified songs.</p>{/if}{/each}
  {:else if song}
    <div class="detail"><div class="cover"><Picture src={recording?.artwork??song.artwork??undefined} fallback={{kind:'tag',id:song.id}}/></div><div><p>{song.artists.join(', ')}</p>{#if song.archived}<Notice kind="partial" message="Archived song"/>{/if}<p>{song.description??''}</p>
      {#each song.tags??[] as tag}<TagChip label={definitions.find(d=>d.key===tag)?.displayName??tag}/>{/each}
      {#if song.release}<p>{song.release}</p>{/if}
      {#if song.rating}<p>Rating {song.rating}/100</p>{/if}
      <button onclick={()=>start(song)}>Edit song and recordings</button></div></div>
    <h2>{recording?recording.version:'Recordings'}</h2>
    {#if recording}<p>{recording.artists?.join(', ')??''} {recording.release??''} {recording.isrc??''}</p>
      {#each recording.tags??[] as tag}<TagChip label={definitions.find(d=>d.key===tag)?.displayName??tag}/>{/each}
    {/if}
    {#each catalog?.recordings.filter(r=>r.songId===song.id)??[] as r}<article><a href={'#songs/'+song.id+'/recordings/'+r.id} onclick={e=>visit(e,'#songs/'+song.id+'/recordings/'+r.id)}>{r.version}</a> <small>{r.archived?'Archived · ':''} {r.bpm?r.bpm+' BPM':''} {r.key??''}</small></article>{/each}
    <h2>Linked scenes</h2>
    {#each usage?.rows.filter(v=>v.doc.songUsages.some(u=>catalog?.recordings.some(r=>r.id===u.recordingId&&r.songId===song.id&&(!recording||r.id===recording.id))))??[] as {row,doc}}
      <article><Card variant="scene" list title={title(row)} meta={doc.songUsages.filter(u=>catalog?.recordings.some(r=>r.id===u.recordingId&&r.songId===song.id&&(!recording||r.id===recording.id))).length+' usages'} href={'#scenes/'+row.id+'/soundtrack'} image={media(row.id,'screenshot',row.paths.screenshot)}>
        {#snippet art()}<Cover kind="scene" id={row.id}/>{/snippet}
      </Card></article>
    {:else}<p>No linked scenes.</p>{/each}
  {:else if catalog}
    <p>{filtered.length} {filtered.length===1?'song':'songs'}</p>
    <div class="actions"><input type="search" aria-label="Search songs" placeholder="Search songs…" bind:value={search} oninput={()=>page=1}/><label><input type="checkbox" bind:checked={showArchived} onchange={()=>page=1}/> Archived</label><button aria-pressed={!list} onclick={()=>list=false}>Grid</button><button aria-pressed={list} onclick={()=>list=true}>List</button><label>Size <input type="range" min="100" max="300" step="10" bind:value={size}/></label></div>
    <div bind:this={grid}><MediaGrid {size} {list}>
      {#each filtered.slice((page-1)*60,page*60) as s (s.id)}
        <Card variant="song" title={s.title} meta={(s.archived?'Archived · ':'')+s.artists.join(', ')+' · '+catalog.recordings.filter(r=>r.songId===s.id).length+' recordings'} href={'#songs/'+s.id} open={e=>visit(e,'#songs/'+s.id)} {list}>
          {#snippet art()}<Picture src={s.artwork??undefined} fallback={{kind:'tag',id:s.id}}/>{/snippet}
        </Card>
      {:else}<p>No songs found.</p>{/each}
    </MediaGrid></div>
    <div class="actions pagination"><button disabled={page<=1} onclick={()=>page--}>Previous</button><span>Page {page}</span><button disabled={page*60>=filtered.length} onclick={()=>page++}>Next</button></div>
  {/if}
  {#if usage?.incomplete}<Notice kind="partial" message={usage.incomplete+' unsupported scene documents'}/>{/if}
</section>
<style>
  .pagination {margin-top:12px}
  section {padding:var(--margin);overflow-wrap:anywhere}
  .header,.actions {display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
  .header {justify-content:space-between}
  h2 {font-size:18px;margin:12px 0}
  article {border-top:1px solid var(--line);padding:12px 0}
  fieldset {max-width:760px;border:0;padding:0;min-width:0}
  fieldset label {display:grid;gap:4px;margin:8px 0;min-width:0}
  fieldset label.tag {display:flex;align-items:center;gap:8px}
  fieldset label.tag input {width:auto}
  fieldset input,fieldset textarea {width:100%;min-width:0}
  .detail {display:flex;gap:16px;flex-wrap:wrap}
  .cover {width:180px;background:var(--raised)}
  a {color:var(--accent)}
  small {color:var(--sub)}
</style>
