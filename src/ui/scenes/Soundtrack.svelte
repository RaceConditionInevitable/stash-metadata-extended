<script lang="ts">
  import type {Scene,Registry,SongUsage} from '../../core/model'
  import {newFact} from '../../core/facts'
  import {isGuidedSignature} from '../../core/questionnaire'
  import {linkRecording} from '../../core/model'
  import {timingOf} from '../../core/time'
  import type {EditSession} from '../../adapters/stash/sceneEdit'
  import {songs} from '../../adapters/stash/songs'
  import Picture from '../taxonomy/Picture.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Notice from '../shared/Notice.svelte'
  let {doc,session,edit,nativeTags=[],duration,summary=false,question=false}:{doc?:Scene|null,session?:EditSession,edit?:()=>void,nativeTags?:{id:string,name:string}[],duration?:number,summary?:boolean,question?:boolean}=$props()
  let catalog=$state<Registry>(),error=$state('')
  const registry=$derived(session?.context.registry??catalog)
  const requiresCatalog=$derived(!session&&!!doc?.songUsages.some(u=>u.recordingId))
  $effect(()=>{
    if(!requiresCatalog) return
    const controller=new AbortController()
    songs(controller.signal).then(v=>catalog=v).catch(e=>{if(!controller.signal.aborted) error=e.message})
    return ()=>controller.abort()
  })
  const review=$derived(doc?.reviewStates.find(r=>r.questionId==='soundtrack' && r.entity.type==='scene'))
  function mark(value:string){
    if(!session) return
    const draft=session.draft
    draft.reviewStates=draft.reviewStates.filter(r=>r.questionId!=='soundtrack'||r.entity.type!=='scene')
    if(value!=='unreviewed') draft.reviewStates.push({questionId:'soundtrack',entity:{type:'scene',id:draft.sceneId},
      ...(value==='unknown'?{status:'reviewed-unknown' as const}:{status:'answered' as const,explicitNone:value==='none',excludedTagKeys:[]})})
  }
  const options=$derived(session?.context.definitions.definitions.flatMap(def=>def.signatures.filter(sig=>
    isGuidedSignature(sig)&&sig.slots[0].allowedTypes.includes('song_usage')).map(sig=>({def,sig})))??[])
  function toggle(u:SongUsage,index:number){
    if(!session) return
    const option=options[index]
    if(!option) return
    const {def,sig}=option
    const fact=newFact(crypto.randomUUID(),def,sig,session.draft.sceneId)
    fact.slots[sig.slots[0].id]=[{type:'song_usage',id:u.id}]
    if(!session.draft.assignments.some(f=>f.tagKey===fact.tagKey&&f.signatureId===fact.signatureId&&f.slots[sig.slots[0].id]?.some(r=>r.type==='song_usage'&&r.id===u.id))) session.draft.assignments.push(fact)
  }
  function add(){
    if(!session) return
    session.draft.songUsages.push({id:crypto.randomUUID(),identityStatus:'unknown',recordingId:null,intervals:[],timing:'unknown'})
    if(review?.status==='answered'&&review.explicitNone) mark('unreviewed')
  }
  function link(index:number,id:string){
    if(!session) return
    const local=session.draft.songUsages[index]
    session.draft.songUsages[index]=id?linkRecording(local,id):{...local,identityStatus:'unknown',recordingId:null}
  }
  function remove(u:SongUsage){
    if(!session) return
    if(session.draft.assignments.some(f=>Object.values(f.slots).flat().some(r=>r.type==='song_usage'&&r.id===u.id)) ||
      session.draft.reviewStates.some(r=>r.entity.type==='song_usage'&&r.entity.id===u.id)){
      error='Remove or reconcile the usage assignments and answers before removing this usage.'
      return
    }
    session.draft.songUsages=session.draft.songUsages.filter(v=>v.id!==u.id)
    if(!session.draft.songUsages.length) mark('unreviewed')
  }
</script>
<div class="header">{#if !question}<h2>Soundtrack</h2>{/if}{#if session && !summary}<button data-primary onclick={add}>Add usage</button>{:else if edit}<button onclick={edit}>{summary?'Open soundtrack':'Edit soundtrack'}</button>{/if}</div>
{#if error}<Notice kind="error" message={error}/>{/if}
{#if session && !summary}
  <label>Soundtrack review
    <select value={review?.status==='answered'?review.explicitNone?'none':'reviewed':review?.status==='reviewed-unknown'?'unknown':'unreviewed'} onchange={e=>mark(e.currentTarget.value)}>
      <option value="unreviewed">Not reviewed</option><option value="unknown">Reviewed, music uncertain</option>
      <option value="reviewed" disabled={!doc?.songUsages.length}>Usages reviewed</option>
      <option value="none" disabled={!!doc?.songUsages.length}>No soundtrack</option>
    </select>
  </label>
{/if}
{#each doc?.songUsages??[] as u,i (u.id)}
  {@const recording=registry?.recordings.find(r=>r.id===u.recordingId)}
  {@const song=registry?.songs.find(s=>s.id===recording?.songId)}
  <article>
    <div class="usage-title"><div class="cover"><Picture src={recording?.artwork??song?.artwork??undefined} fallback={{kind:'tag',id:recording?.id??doc?.sceneId+'/'+u.id}}/></div><div><strong>{song?.title??u.label??'Unidentified song'} {recording?'· '+recording.version:''}</strong><small>Usage {i+1}</small></div></div>
    {#if song}<a href={'#songs/'+encodeURIComponent(song.id)+'/recordings/'+encodeURIComponent(recording!.id)}>{song.artists.join(', ')||'Open recording'}</a>{/if}
    {#if duration && u.intervals.length}
      <div class="timeline" aria-label="Timing ranges">{#each u.intervals as range}<span style:left={100*range.start/duration+'%'} style:width={100*(range.end-range.start)/duration+'%'}></span>{/each}</div>
    {/if}
    {#if !session || summary}<p>{u.intervals.map(t=>t.start+'–'+t.end+' s').join(', ')||timingOf(u)}</p>{/if}
    {#each doc?.assignments.filter(f=>Object.values(f.slots).flat().some(r=>r.type==='song_usage'&&r.id===u.id))??[] as f}
      <TagChip label={session?.context.definitions.definitions.find(d=>d.key===f.tagKey)?.displayName??nativeTags.find(t=>'native:'+t.id===f.tagKey)?.name??f.tagKey}/>
    {/each}
    {#if session && !summary}
      <label>Local label<input value={u.label??''} oninput={e=>u.label=e.currentTarget.value||undefined}/></label>
      <label>Recording<select value={u.recordingId??''} onchange={e=>link(i,e.currentTarget.value)}>
        <option value="">Unidentified</option>
        {#each registry?.songs.filter(s=>!s.archived||s.id===recording?.songId)??[] as song}
          <optgroup label={song.title+' · '+song.artists.join(', ')}>{#each registry?.recordings.filter(r=>r.songId===song.id&&(!r.archived||r.id===u.recordingId))??[] as r}<option value={r.id}>{r.version}</option>{/each}</optgroup>
        {/each}
      </select></label>
      <label>Timing<select value={timingOf(u)} onchange={e=>{u.timing=e.currentTarget.value as SongUsage['timing'];if(u.timing!=='ranges')u.intervals=[]}}>
        <option value="unknown">Unknown boundaries</option><option value="whole-file">Whole file</option><option value="ranges">Intervals</option>
      </select></label>
      {#if timingOf(u)==='ranges'}
        {#each u.intervals as range,j}
          <div class="pair"><label>Start (s)<input type="number" min="0" step="any" bind:value={range.start}/></label>
          <label>End (s)<input type="number" min="0" step="any" bind:value={range.end}/></label><button onclick={()=>u.intervals.splice(j,1)}>Remove range</button></div>
        {/each}
        <button onclick={()=>u.intervals.push({start:0,end:doc?.durationSeconds??1})}>Add interval</button>
      {/if}
      <div class="pair">
        <label>Source offset (s)<input type="number" min="0" step="any" bind:value={u.sourceOffset}/></label>
        <label>Speed factor<input type="number" min="0.01" step="any" bind:value={u.speed}/></label>
        <label>Pitch adjustment<input type="number" step="any" bind:value={u.pitch}/></label>
      </div>
      <label>Notes<textarea rows="2" bind:value={u.notes}></textarea></label>
      {#if song?.tags?.length||recording?.tags?.length}
        <details><summary>Linked metadata suggestions</summary>
          {#each [...new Set([...(song?.tags??[]),...(recording?.tags??[])])] as key}
            {@const j=options.findIndex(o=>o.def.key===key)}
            <p>{session.context.definitions.definitions.find(d=>d.key===key)?.displayName??key}
              {#if j>=0}<button onclick={()=>toggle(u,j)}>Apply to usage</button>{/if}
            </p>
          {/each}
        </details>
      {/if}
      <label>Add usage tag<select value="" onchange={e=>{if(e.currentTarget.value!=='')toggle(u,Number(e.currentTarget.value));e.currentTarget.value=''}}>
        <option value="">Choose a tag…</option>
        {#each options as {def,sig},j}<option value={j}>{def.displayName} · {sig.id}</option>{/each}
      </select></label>
      <small>Review or remove assignments in Relationships.</small>
      <button onclick={()=>remove(u)}>Remove usage</button>
    {/if}
  </article>
{:else}
  <p>{review?.status==='answered'&&review.explicitNone?'No soundtrack':review?.status==='reviewed-unknown'?'Music uncertain':'Soundtrack not reviewed'}</p>
{/each}
<style>
  .usage-title {display:flex;gap:12px;align-items:center;margin-bottom:8px}
  .cover {width:64px;flex:none}
  .header,.pair {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .header {justify-content:space-between}
  h2 {font-size:18px;margin:6px 0}
  .timeline {position:relative;height:9px;background:var(--raised);margin:8px 0;overflow:hidden}
  .timeline span {position:absolute;height:100%;background:var(--accent)}
  article {border-top:1px solid var(--line);padding:12px 0}
  label {display:grid;gap:4px;margin:8px 0;min-width:0}
  input,textarea,select {width:100%;min-width:0}
  .pair label {flex:1 1 100px}
  small {color:var(--sub);display:block}
  a {color:var(--accent)}
</style>
