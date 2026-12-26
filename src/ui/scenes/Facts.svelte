<script lang="ts">
  import {characterName} from '../../core/identity'
  import {tick} from 'svelte'
  import {beginEdit,sceneDocument,portrait,type EditSession} from '../../adapters/stash/sceneEdit'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import {portraitVisual} from '../characters/portrait'
  import type {Upload} from '../../adapters/stash/artwork'
  import {factView,newFact,participants} from '../../core/facts'
  import type {Definition,Signature,EntityRef} from '../../core/model'
  import type {Category} from '../../core/taxonomy'
  import {refKey} from '../../core/relationships'
  import {validateDomain} from '../../core/validate'
  import {paths,image} from '../taxonomy/catalog'
  import Notice from '../shared/Notice.svelte'
  import Picture from '../taxonomy/Picture.svelte'
  import ReferenceTree from '../shared/ReferenceTree.svelte'
  import TimingFields from '../shared/TimingFields.svelte'
  import SlotEditor from '../shared/SlotEditor.svelte'

  let {row,session,focusId,character,appearance,performer,open,people:providedPeople,position,timingSelection,categories=[],eligible,contextEntity,uploads=[]}:{
    row:SceneDetail,session?:EditSession,focusId?:string,character?:string,appearance?:string,performer?:string,
    open?:(id:string)=>void,people?:SceneDetail['performers'],position?:number,timingSelection?:{kind:'appearance'|'assignment'|'song_usage';id:string;range?:number},
    categories?:Category[],eligible?:{definition:Definition,signature:Signature}[],contextEntity?:EntityRef,uploads?:Upload[]
  }=$props()
  let saved=$state.raw<EditSession>(),error=$state(''),retry=$state(0)
  const empty=$derived.by(()=>{try{return !sceneDocument(row)?.assignments.length}catch{return false}})
  $effect(()=>{
    if(session || empty) return
    const controller=new AbortController()
    retry;saved=undefined;error=''
    beginEdit(row,paths,controller.signal).then(result=>{if(!controller.signal.aborted)saved=result}).catch(e=>{if(!controller.signal.aborted)error=e.message})
    return ()=>controller.abort()
  })
  const data=$derived(session??saved)
  const people=$derived(providedPeople??data?.knownPeople??row.performers)
  const doc=$derived(data?.draft)
  const definitions=$derived(data?.context.definitions.definitions??[])
  const choices=$derived(eligible?.map(o=>({def:o.definition,sig:o.signature}))??definitions.flatMap(def=>def.signatures.map(sig=>({def,sig}))))
  const selectable=$derived(definitions.filter(d=>choices.some(c=>c.def.key===d.key)))
  const artwork=$derived(selectable.map(d=>({key:d.key,native:data?.artwork.get(d.key)?.native,artwork:data?.artwork.get(d.key)?.key??null})))
  const entities=$derived(doc?participants(doc,people,data?.context.registry):undefined)
  const candidateRows=$derived(entities?.options.map(option=>{
    const ref=option.ref
    const look=doc?.appearances.find(a=>ref.type==='appearance'&&a.id===ref.id)
    const local=doc?.characters.find(c=>c.id===(look?.characterId??(ref.type==='character'?ref.id:undefined)))
    const person=people.find(p=>p.id===(ref.type==='performer'?ref.id:local?.performerId))
    const usage=doc?.songUsages.find(u=>ref.type==='song_usage'&&u.id===ref.id)
    const recording=data?.context.registry.recordings.find(r=>(ref.type==='recording'&&r.id===ref.id)||r.id===usage?.recordingId)
    const song=data?.context.registry.songs.find(s=>(ref.type==='song'&&s.id===ref.id)||s.id===recording?.songId)
    const visual=local&&doc?portraitVisual({scene:doc.sceneId,title:row.title,character:local,person,look,variants:doc.appearances.filter(a=>a.characterId===local.id)},uploads):undefined
    const name=local?characterName(local,people):undefined
    const global=ref.type==='performer'&&person?person.name+' · Global character':undefined
    const label=ref.type==='scene'?'This scene':look?(name??'Character')+' / '+look.label:name??global??(usage?song?.title??usage.label??'Unidentified song':option.label)
    const fallback=visual?.fallback??(person?{kind:'character' as const,id:'performer/'+person.id}:usage?{kind:'tag' as const,id:recording?.id??doc?.sceneId+'/'+usage.id}:song||recording?{kind:'tag' as const,id:recording?.id??song!.id}:undefined)
    return {...option,label,image:visual?.native??visual?.source??(person?portrait(person):image(recording?.artwork??song?.artwork)),fallback}
  })??[])
  const candidates=$derived(candidateRows.map((candidate,index)=>({
    ...candidate,label:candidateRows.some(other=>other!==candidate&&other.ref.type===candidate.ref.type&&other.label===candidate.label)?candidate.label+' · '+candidate.ref.type+' '+(index+1):candidate.label
  })))
  function label(ref:EntityRef){return candidates.find(c=>refKey(c.ref)===refKey(ref))?.label??entities?.label(ref)??ref.type}
  function tagArt(key:string){const art=data?.artwork.get(key);return art?.native??image(art?.key)}
  const check=$derived(session && validateDomain({...session.draft,assignments:session.draft.assignments.map(f=>f.id===active?{...f,status:'confirmed' as const}:f)},{...session.context,performerIds:[...new Set([...session.context.performerIds,...people.map(p=>p.id)])]}))
  let active=$state<string>(),root:HTMLDivElement,picking=$state(false),tag=$state('')
  let perspectivesByFact=$state<Record<string,Record<string,EntityRef>>>({})
  function choosePerspective(id:string,slotId:string,subject:EntityRef){
    perspectivesByFact[id]={...perspectivesByFact[id],[slotId]:subject}
  }
  $effect(()=>{if(focusId&&session)active=focusId})
  const rows=$derived(doc?.assignments.map(f=>{
    const view=factView(f,definitions,label)
    const lines=view.lines.filter(({subject:r})=>appearance?r.type==='appearance'&&r.id===appearance:
      (!character&&!performer)||(r.type==='performer'&&r.id===performer)||
      (!!character&&((r.type==='character'&&r.id===character)||(r.type==='appearance'&&doc?.appearances.some(a=>a.id===r.id&&a.characterId===character)))))
    return {f,...view,lines}
  }).filter(v=>(!(character||performer)||v.lines.length)&&(!eligible||choices.some(c=>c.def.key===v.f.tagKey&&c.sig.id===v.f.signatureId))&&(!contextEntity||contextEntity.type==='scene'||Object.values(v.f.slots).flat().some(r=>refKey(r)===refKey(contextEntity))||v.f.id===active))??[])
  $effect(()=>{const id=active??focusId;if(id&&data)void tick().then(()=>Array.from(root?.querySelectorAll<HTMLElement>('article[data-fact]')??[]).find(node=>(node as HTMLElement).dataset.fact===id)?.focus({preventScroll:!!session}))})
  function add(def:Definition,sig:Signature){
    if(!session)return
    const fact=newFact(crypto.randomUUID(),def,sig,row.id)
    if(contextEntity&&contextEntity.type!=='scene'){
      const matching=sig.slots.filter(s=>s.allowedTypes.includes(contextEntity!.type))
      if(matching.length===1)fact.slots[matching[0].id]=[{...contextEntity}]
    }
    fact.status='draft';session.draft.assignments.push(fact);active=fact.id;picking=false;tag=''
    void tick().then(()=>root.querySelector('[data-fact="'+fact.id+'"]')?.scrollIntoView({block:'nearest'}))
  }
  const messages:Record<string,string>={cardinality:'Check the role count','duplicate-in-slot':'Choose distinct participants','opposite-roles':'Opposing roles must be distinct',exclusive:'Participant already occupies an exclusive role','duplicate-fact':'This assignment already exists','interval-policy':'Check required timing','invalid-shape':'Check interval bounds and overlap','outside-file':'Range exceeds the file duration','timing-mismatch':'Add a range or change timing'}
</script>
<div bind:this={root}>
  {#if !session && empty}<p>{focusId?'Assignment not found in this scene.':'No relationships yet.'}</p>
  {:else if error}<Notice kind="error" message={error} retry={()=>retry++}/>
  {:else if !data||!doc||!entities}<Notice kind="loading" message="Loading assignments…"/>
  {:else}
    {#if session}
      <div class="actions"><button data-primary onclick={()=>{picking=!picking;tag=''}} disabled={!choices.length}>{picking?'Close tag selection':'Add assignment'}</button>{#if !choices.length}<small>No eligible assignment signatures.</small>{/if}</div>
      {#if picking}
        <section class="selector" aria-label="Assignment tag selection">
          <h3>Select tag</h3>
          <ReferenceTree kind="selection" selected="" change={()=>{}} {categories} definitions={selectable} showKeys={false} {artwork} selectedTags={tag?[tag]:[]} changeTag={key=>tag=key}/>
          {#if tag}<h3>Select signature · {definitions.find(d=>d.key===tag)?.displayName}</h3>
            <div class="signatures">{#each choices.filter(c=>c.def.key===tag) as {def,sig}}<button onclick={()=>add(def,sig)}><strong>{sig.id}</strong><small>{sig.slots.map(s=>s.label+' '+s.min+'–'+(s.max??'∞')).join(' · ')}</small></button>{/each}</div>
          {/if}
        </section>
      {/if}
    {/if}
    {#if focusId&&!session&&!rows.some(v=>v.f.id===focusId)}<Notice kind="missing" message="Assignment not found in this scene."/>{/if}
    {#each [...rows].sort((a,b)=>Number(b.f.id===active)-Number(a.f.id===active)) as {f,title,sig,time,lines,description} (f.id)}
      {@const index=doc.assignments.indexOf(f)}
      {@const issues=check&&!check.ok?check.issues.filter(i=>i.path.includes('assignments')&&i.path[2]===index):[]}
      {@const outsideContext=!!contextEntity&&contextEntity.type!=='scene'&&!Object.values(f.slots).flat().some(r=>refKey(r)===refKey(contextEntity))}
      {@const selected=lines.filter(line=>{
        const subject=perspectivesByFact[f.id]?.[line.slotId]
        return subject&&refKey(subject)===refKey(line.subject)
      }).filter((line,i,list)=>list.findIndex(other=>other.slotId===line.slotId)===i)}
      <article tabindex="-1" data-fact={f.id} data-editing={session&&active===f.id?true:undefined}>
        <header><div class="tag-art"><Picture src={tagArt(f.tagKey)} fallback={{kind:'tag',id:f.tagKey}}/></div><div class="heading"><strong>{definitions.find(d=>d.key===f.tagKey)?.displayName??f.tagKey}</strong><small>{sig?.slots.map(s=>s.label).join(' · ')??title} · {time}{f.status==='draft'?' · Draft':''}</small></div>
          {#if session&&sig&&active!==f.id}<button onclick={()=>active=f.id}>Edit assignment</button>{:else if !session&&open}<button onclick={()=>open?.(f.id)}>Edit assignment</button>{/if}
        </header>
        {#if session&&active!==f.id&&issues.length}
          <Notice kind="conflict" message={issues.map(issue=>messages[issue.code]??issue.code).join(' · ')}/>
        {/if}
        {#if session&&sig&&active===f.id}
          {#key f.id}<SlotEditor signature={sig} slots={f.slots} {candidates} issues={issues.filter(i=>sig.slots.some(s=>s.id===i.path[4])).map(i=>({slotId:String(i.path[4]),message:messages[i.code]??i.code}))} change={(slotId,refs)=>f.slots[slotId]=refs} inspect={(slotId,subject)=>choosePerspective(f.id,slotId,subject)}>
            {#snippet preview()}<div class="preview"><p class="description">{description}</p>
              {#each selected as line}{#if sig.roleDescriptions?.[line.slotId]||sig.perspectiveTemplates[line.slotId]}<p class="perspective"><small>{sig.slots.find(s=>s.id===line.slotId)?.label}</small>{line.text}</p>{/if}{/each}
            </div>{/snippet}
          </SlotEditor>{/key}
          {#each issues.filter(i=>!sig.slots.some(s=>s.id===i.path[4])) as issue}<Notice kind="error" message={messages[issue.code]??issue.code}/>{/each}
          {#if outsideContext}<Notice kind="error" message={"Include "+label(contextEntity!)+" in an eligible slot for this question."}/>{/if}
          <TimingFields item={f} duration={doc.durationSeconds??row.files[0]?.duration} {position} selectedRange={timingSelection?.kind==='assignment'&&timingSelection.id===f.id?timingSelection.range:undefined} caption={'Timing · '+sig.intervalPolicy} intervalPolicy={sig.intervalPolicy} addLabel="Add range" removeLabel="Remove range"/>
          <div class="actions"><button data-primary disabled={!!issues.length||outsideContext} onclick={()=>{f.status='confirmed';active=undefined}}>Confirm assignment</button><button onclick={()=>{session!.draft.assignments.splice(index,1);active=undefined}}>Remove assignment</button></div>
        {:else}
          <div class="summary-roles">
            {#each sig?.slots??[] as slot}
              <section><small>{slot.label}</small><div class="members">
                {#each f.slots[slot.id]??[] as ref}
                  <button class="member" aria-label={label(ref)+' · '+slot.label}
                    aria-pressed={selected.some(line=>line.slotId===slot.id&&refKey(line.subject)===refKey(ref))}
                    onclick={()=>choosePerspective(f.id,slot.id,ref)}><div class="member-art"><Picture src={candidates.find(c=>refKey(c.ref)===refKey(ref))?.image} fallback={candidates.find(c=>refKey(c.ref)===refKey(ref))?.fallback??{kind:['character','appearance','performer'].includes(ref.type)?'character':'tag',id:refKey(ref)}}/></div><span>{label(ref)}</span></button>
                {:else}<span class="empty">Empty</span>{/each}
              </div></section>
            {/each}
          </div>
          <p class="description">{description}</p>
          {#if selected.length||character||appearance}
            {#each selected.length?selected:lines as line}
              <div class="perspective-line"><small>{sig?.slots.find(slot=>slot.id===line.slotId)?.label??line.slotId}</small>
                {#if !session}<a href={'#scenes/'+row.id+'/assignments/'+encodeURIComponent(f.id)}>{line.text}</a>{:else}<p class="perspective">{line.text}</p>{/if}
              </div>
            {/each}
          {:else if !session}<a href={'#scenes/'+row.id+'/assignments/'+encodeURIComponent(f.id)}>Open assignment</a>{/if}
        {/if}
        <details class="technical"><summary>Assignment details</summary><small>{f.id} · {f.signatureId} · {f.origin} · {f.status} · Revision {f.definitionRevision??'—'}</small></details>
      </article>
    {:else}<p>No relationships yet.</p>{/each}
  {/if}
</div>
<style>
  article {scroll-margin-top:calc(var(--bar) + 12px);border-top:1px solid var(--line);margin-top:10px;padding:10px 0;overflow-wrap:anywhere;min-width:0}
  article:focus {outline:1px solid var(--accent);outline-offset:2px}
  header,.actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}
  .tag-art{width:54px;flex:none}.heading{flex:1;min-width:100px}small{display:block;color:var(--sub);font-size:12px}
  .summary-roles{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.summary-roles section{min-width:100px;flex:1;border:1px solid var(--line);padding:6px;background:var(--raised)}
  .members{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}.member{display:flex;align-items:center;gap:6px;max-width:100%;padding:4px;font-size:12px;white-space:normal;overflow-wrap:anywhere;text-align:left}.member-art{width:48px;height:48px;flex:none;overflow:hidden}.member-art :global(span),.member-art :global(svg),.member-art :global(img){width:100%;height:100%;object-fit:contain;min-width:0}.empty{color:var(--sub)}
  .preview{border-left:2px solid var(--accent);background:var(--active);padding:4px 8px}
  .description{font-size:14px;margin:6px 0}.perspective{color:var(--accent);margin:4px 0}a{display:block;color:var(--accent)}
  .perspective-line{padding:4px 0;border-top:1px solid var(--line)}
  .technical{font-size:12px;color:var(--sub);margin-top:5px}summary{cursor:pointer}
  .selector{padding:10px;border:1px solid var(--line);margin:8px 0}.selector h3{margin:4px 0 8px;font-size:14px}.signatures{display:flex;gap:6px;flex-wrap:wrap}.signatures button{white-space:normal;text-align:left}
</style>
