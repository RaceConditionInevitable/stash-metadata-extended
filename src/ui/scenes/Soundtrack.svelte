<script lang="ts">
  import type {Snippet} from 'svelte'
  import type {Scene,Registry,SongUsage} from '../../core/model'
  import {newFact} from '../../core/facts'
  import {isGuidedSignature} from '../../core/questionnaire'
  import {linkRecording} from '../../core/model'
  import TimingFields from '../shared/TimingFields.svelte'
  import {timingOf} from '../../core/time'
  import type {EditSession} from '../../adapters/stash/sceneEdit'
  import {songs} from '../../adapters/stash/songs'
  import {image} from '../taxonomy/catalog'
  import Card from '../shared/Card.svelte'
  import Picture from '../taxonomy/Picture.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Notice from '../shared/Notice.svelte'
  let {doc,session,edit,nativeTags=[],duration,summary=false,question=false,questionId='soundtrack',navigation,position,timingSelection}:{doc?:Scene|null,session?:EditSession,edit?:()=>void,nativeTags?:{id:string,name:string}[],duration?:number,summary?:boolean,question?:boolean,questionId?:string,navigation?:Snippet,position?:number,timingSelection?:{kind:'appearance'|'assignment'|'song_usage';id:string;range?:number}}=$props()
  let active=$state<string>(),picker=$state<string>(),songChoice=$state(''),query=$state('')
  $effect(()=>{if(timingSelection?.kind==='song_usage')active=timingSelection.id})
  function selectSong(id:string){picker=id;songChoice='';query=''}
  let catalog=$state<Registry>(),error=$state('')
  const registry=$derived(session?.context.registry??catalog)
  const requiresCatalog=$derived(!session&&!!doc?.songUsages.some(u=>u.recordingId))
  $effect(()=>{
    if(!requiresCatalog) return
    const controller=new AbortController()
    songs(controller.signal).then(v=>catalog=v).catch(e=>{if(!controller.signal.aborted) error=e.message})
    return ()=>controller.abort()
  })
  const review=$derived(doc?.reviewStates.find(r=>r.questionId===questionId && r.entity.type==='scene'))
  function mark(value:string){
    if(!session) return
    const draft=session.draft
    draft.reviewStates=draft.reviewStates.filter(r=>r.questionId!==questionId||r.entity.type!=='scene')
    if(value!=='unreviewed') draft.reviewStates.push({questionId,entity:{type:'scene',id:draft.sceneId},
      ...(value==='not-applicable'?{status:'not-applicable' as const}:value==='unknown'?{status:'reviewed-unknown' as const}:{status:'answered' as const,explicitNone:value==='none',excludedTagKeys:[]})})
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
  function add(recordingId?:string){
    if(!session) return
    const usage:SongUsage={id:crypto.randomUUID(),identityStatus:'unknown',recordingId:null,intervals:[],timing:'unknown'}
    session.draft.songUsages.push(recordingId?linkRecording(usage,recordingId):usage)
    picker=undefined
    if(review?.status==='answered'&&review.explicitNone) mark('unreviewed')
  }
  function link(index:number,id:string){
    if(!session) return
    const local=session.draft.songUsages[index]
    session.draft.songUsages[index]=id?linkRecording(local,id):{...local,identityStatus:'unknown',recordingId:null}
    picker=undefined
  }
  function chooseRecording(id:string){
    if(picker==='')add(id)
    else if(session){const index=session.draft.songUsages.findIndex(u=>u.id===picker);if(index>=0)link(index,id)}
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
<div class="header">{#if !question}<h2>Soundtrack</h2>{/if}{#if session && !summary}<div class="actions"><button data-primary onclick={()=>selectSong('')}>Add usage</button><button onclick={()=>add()}>Add unidentified usage</button></div>{:else if edit}<button onclick={edit}>{summary?'Open soundtrack':'Edit soundtrack'}</button>{/if}</div>
{#if error}<Notice kind="error" message={error}/>{/if}
{#if session && !summary}
  <div class="review"><label>Soundtrack review
    <select value={review?.status==='answered'?review.explicitNone?'none':'reviewed':review?.status==='reviewed-unknown'?'unknown':review?.status==='not-applicable'?'not-applicable':'unreviewed'} onchange={e=>mark(e.currentTarget.value)}>
      <option value="unreviewed">Not reviewed</option><option value="unknown">Reviewed, music uncertain</option>
      <option value="reviewed" disabled={!doc?.songUsages.length}>Usages reviewed</option>
      <option value="none" disabled={!!doc?.songUsages.length}>No soundtrack</option><option value="not-applicable">Not applicable</option>
    </select>
  </label>{@render navigation?.()}</div>
  {#if picker!==undefined}
    <section class="selector" aria-label="Song usage selection">
      <div class="actions"><strong>{songChoice?'Select recording':'Select song'}</strong><button onclick={()=>picker=undefined}>Close selection</button></div>
      {#if songChoice}
        {@const song=registry?.songs.find(s=>s.id===songChoice)}
        <div class="actions"><button onclick={()=>songChoice=''}>Back to songs</button><b>{song?.title}</b></div>
        <input type="search" aria-label="Search recordings" placeholder="Search recordings" bind:value={query}/>
        <div class="cards">{#each registry?.recordings.filter(r=>r.songId===songChoice&&!r.archived&&r.version.toLowerCase().includes(query.toLowerCase()))??[] as r (r.id)}
          <Card variant="tag" title={r.version} meta={song?.title??''} open={()=>chooseRecording(r.id)}>{#snippet art()}<Picture src={r.artwork??song?.artwork??undefined} fallback={{kind:'tag',id:r.id}}/>{/snippet}</Card>
        {:else}<p>No matching recordings.</p>{/each}</div>
      {:else}
        <input type="search" aria-label="Search songs" placeholder="Search songs or artists" bind:value={query}/>
        <div class="cards">{#each registry?.songs.filter(s=>!s.archived&&[s.title,...s.artists].join(' ').toLowerCase().includes(query.toLowerCase()))??[] as song (song.id)}
          <Card variant="tag" title={song.title} meta={song.artists.join(', ')} open={()=>{songChoice=song.id;query=''}}>{#snippet art()}<Picture src={song.artwork??undefined} fallback={{kind:'tag',id:song.id}}/>{/snippet}</Card>
        {:else}<p>No matching songs.</p>{/each}</div>
      {/if}
    </section>
  {/if}
{/if}
{#each doc?.songUsages??[] as u,i (u.id)}
  {@const recording=registry?.recordings.find(r=>r.id===u.recordingId)}
  {@const song=registry?.songs.find(s=>s.id===recording?.songId)}
  <article aria-label={"Usage "+(i+1)}>
    <div class="usage-title">
      <div class="cover"><Picture src={recording?.artwork??song?.artwork??undefined} fallback={{kind:'tag',id:recording?.id??doc?.sceneId+'/'+u.id}}/></div>
      <div class="usage-copy">
        <strong>{song?.title??u.label??'Unidentified song'}{recording?' · '+recording.version:''}</strong>
        <small>{song?.artists.join(', ')||(!recording?'Scene-local unidentified usage':'Artist not recorded')}</small>
        <small>{u.intervals.map(t=>t.start+'–'+t.end+' s').join(', ')||(timingOf(u)==='whole-file'?'Whole file':'Timing unknown')}</small>
        {#if duration && u.intervals.length}<div class="timeline" aria-label="Timing ranges">{#each u.intervals as range}<span style:left={100*range.start/duration+'%'} style:width={100*(range.end-range.start)/duration+'%'}></span>{/each}</div>{/if}
        <div class="tags">{#each doc?.assignments.filter(f=>Object.values(f.slots).flat().some(r=>r.type==='song_usage'&&r.id===u.id))??[] as f}
          <TagChip label={session?.context.definitions.definitions.find(d=>d.key===f.tagKey)?.displayName??nativeTags.find(t=>'native:'+t.id===f.tagKey)?.name??f.tagKey}/>
        {/each}</div>
        <div class="actions">
          {#if session && !summary}<button onclick={()=>selectSong(u.id)}>{recording?'Change recording':'Identify usage'}</button><button onclick={()=>active=active===u.id?undefined:u.id}>{active===u.id?'Close usage details':'Edit usage'}</button>{/if}
          {#if song}<a href={'#songs/'+encodeURIComponent(song.id)+'/recordings/'+encodeURIComponent(recording!.id)}>Open recording</a>{/if}
        </div>
      </div>
    </div>
    {#if session && !summary}
      {#if active===u.id}
      <label>Local label<input value={u.label??''} oninput={e=>u.label=e.currentTarget.value||undefined}/></label>
      {#if recording}<button onclick={()=>link(i,'')}>Unlink recording</button>{/if}
      <TimingFields item={u} {duration} {position} selectedRange={timingSelection?.kind==='song_usage'&&timingSelection.id===u.id?timingSelection.range:undefined} removeLabel="Remove range"/>
      <div class="pair">
        <label>Source offset (s)<input type="number" min="0" step="any" bind:value={u.sourceOffset}/></label>
        <label>Speed factor<input type="number" min="0.01" step="any" bind:value={u.speed}/></label>
        <label>Pitch adjustment<input type="number" step="any" bind:value={u.pitch}/></label>
      </div>
      <label>Notes<textarea rows="2" bind:value={u.notes}></textarea></label>
      <button onclick={()=>remove(u)}>Remove usage</button>
      {/if}
      {#if song?.tags?.length||recording?.tags?.length}
        <details open={active===u.id||undefined}><summary>Linked metadata suggestions</summary>
          {#each [...new Set([...(song?.tags??[]),...(recording?.tags??[])])] as key}
            {@const eligible=options.map((o,j)=>({...o,j})).filter(o=>o.def.key===key)}
            {@const art=session.artwork.get(key)}
            <div class="suggestion"><div class="tag-art"><Picture src={art?.native??image(art?.key)} fallback={{kind:'tag',id:key}}/></div><span>{session.context.definitions.definitions.find(d=>d.key===key)?.displayName??key}</span>
              {#each eligible as o}
                {@const applied=doc?.assignments.some(f=>f.tagKey===key&&f.signatureId===o.sig.id&&Object.values(f.slots).flat().some(r=>r.type==='song_usage'&&r.id===u.id))}
                <button disabled={applied} onclick={()=>toggle(u,o.j)}>{applied?'Applied':'Apply to usage'}{eligible.length>1?' · '+o.sig.id:''}</button>
              {:else}<small>No eligible usage signature</small>{/each}
            </div>
          {/each}
        </details>
      {/if}
      {#if active===u.id}<label>Add usage tag<select value="" onchange={e=>{if(e.currentTarget.value!=='')toggle(u,Number(e.currentTarget.value));e.currentTarget.value=''}}>
        <option value="">Choose a tag…</option>
        {#each options as {def,sig},j}<option value={j}>{def.displayName} · {sig.id}</option>{/each}
      </select></label>
      <small>Review or remove assignments in Relationships.</small>
      {/if}
    {/if}
  </article>
{:else}
  <p>{review?.status==='answered'&&review.explicitNone?'No soundtrack':review?.status==='reviewed-unknown'?'Music uncertain':review?.status==='not-applicable'?'Not applicable':'Soundtrack not reviewed'}</p>
{/each}
<style>
  .usage-title {display:flex;gap:12px;align-items:start;margin-bottom:4px}
  .usage-copy{flex:1;min-width:0;overflow-wrap:anywhere}.tags{display:flex;gap:4px;flex-wrap:wrap}.tags:empty{display:none}
  .cover {width:88px;flex:none}
  .actions,.suggestion {display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0}
  .selector {padding:8px;border:1px solid var(--line);margin:8px 0}
  .cards {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,130px),1fr));gap:10px;margin:10px 0}
  .review{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap}.review label{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.review select{width:auto;max-width:100%}
  .cards :global(.copy b),.cards :global(.copy small){white-space:normal}
  .tag-art {width:40px;flex:none}.suggestion span{flex:1}
  .header,.pair {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .header {justify-content:space-between}
  h2 {font-size:18px;margin:6px 0}
  .timeline {position:relative;height:6px;background:var(--raised);margin:4px 0;overflow:hidden}
  .timeline span {position:absolute;height:100%;background:var(--accent)}
  article {border-top:1px solid var(--line);padding:12px 0}
  label {display:grid;gap:4px;margin:8px 0;min-width:0}
  input,textarea,select {width:100%;min-width:0}
  .pair label {flex:1 1 100px}
  small {color:var(--sub);display:block}
  a {color:var(--accent)}
</style>
