<script lang="ts">
  import {tick} from 'svelte'
  import {beginEdit,sceneDocument,type EditSession} from '../../adapters/stash/sceneEdit'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import {factView,newFact,participants} from '../../core/facts'
  import {validateDomain} from '../../core/validate'
  import {timingOf} from '../../core/time'
  import {paths} from '../taxonomy/catalog'
  import Notice from '../shared/Notice.svelte'

  let {row,session,focusId,character,appearance,open}:{
    row:SceneDetail,session?:EditSession,focusId?:string,character?:string,appearance?:string,
    open?:(id:string)=>void
  }=$props()
  let saved=$state.raw<EditSession>(),error=$state(''),retry=$state(0)
  const empty=$derived.by(()=>{
    try {return !sceneDocument(row)?.assignments.length} catch {return false}
  })
  $effect(()=>{
    if(session || empty) return
    const controller=new AbortController()
    retry
    saved=undefined
    error=''
    beginEdit(row,paths,controller.signal).then(result=>{
      if(!controller.signal.aborted) saved=result
    }).catch(e=>{if(!controller.signal.aborted) error=e.message})
    return ()=>controller.abort()
  })
  const data=$derived(session??saved)
  const doc=$derived(data?.draft)
  const definitions=$derived(data?.context.definitions.definitions??[])
  const choices=$derived([...definitions].sort((a,b)=>a.displayName.localeCompare(b.displayName,'en') ||
    a.key.localeCompare(b.key,'en')).flatMap(def=>def.signatures.map(sig=>({def,sig}))))
  const entities=$derived(doc?participants(doc,row.performers):undefined)
  const check=$derived(session && validateDomain(session.draft,session.context))
  let selected=$state(0),active=$state<string>(),root:HTMLDivElement
  const current=$derived(active??focusId)
  const rows=$derived(doc?.assignments.map(f=>{
    const view=factView(f,definitions,entities!.label)
    const lines=view.lines.filter(({subject:r})=>appearance?r.type==='appearance' && r.id===appearance:
      !character || (r.type==='character' && r.id===character) ||
      (r.type==='appearance' && doc?.appearances.some(a=>a.id===r.id && a.characterId===character)))
    return {f,...view,lines}
  }).filter(v=>!character || v.lines.length)??[])
  $effect(()=>{
    const id=current
    if(id && data) void tick().then(()=>Array.from(root?.querySelectorAll('article')??[])
      .find(node=>node.dataset.fact===id)?.focus())
  })
  function add(){
    const option=choices[selected]
    if(!session || !option) return
    const fact=newFact(crypto.randomUUID(),option.def,option.sig,row.id)
    session.draft.assignments.push(fact)
    active=fact.id
  }
  const messages:Record<string,string>={
    cardinality:'Check the role count', 'duplicate-in-slot':'Choose distinct participants',
    'opposite-roles':'Opposing roles must be distinct',exclusive:'Participant already occupies an exclusive role',
    'duplicate-fact':'This assignment already exists','interval-policy':'Check required timing',
    'invalid-shape':'Check interval bounds and overlap','outside-file':'Range exceeds the file duration',
    'timing-mismatch':'Add a range or change timing'
  }
</script>

<div bind:this={root}>
  {#if !session && empty}
    <p>{focusId?'Assignment not found in this scene.':'No relationships yet.'}</p>
  {:else if error}<Notice kind="error" message={error} retry={()=>retry++}/>
  {:else if !data || !doc || !entities}<Notice kind="loading" message="Loading assignments…"/>
  {:else}
    {#if session}
      {#if choices.length}
        <label>Tag and signature
          <select bind:value={selected}>
            {#each choices as {def,sig},i}
              <option value={i}>{def.displayName} #{data.mappings.find(m=>m.key===def.key)?.tagId} · {sig.id}{sig.repeatable?' · Repeatable':''}</option>
            {/each}
          </select>
        </label>
        <button onclick={add}>Add assignment</button>
      {:else}<p>Configure a tag signature in All Tags first.</p>{/if}
    {/if}
    {#if focusId && !session && !rows.some(v=>v.f.id===focusId)}
      <Notice kind="missing" message="Assignment not found in this scene."/>
    {/if}
    {#each rows as {f,title,sig,roles,time,lines} (f.id)}
      {@const index=doc.assignments.indexOf(f)}
      <article tabindex="-1" data-fact={f.id}>
        <strong>{title}</strong>
        <small>{f.origin} · {f.status} · {f.id.slice(0,8)}</small>
        {#if !character}<p>{roles}</p>{/if}
        <p>{time}</p>
        {#each lines as line}
          {#if session}
            <button class="line" onclick={()=>{active=f.id;open?.(f.id)}}>{line.text}</button>
          {:else}
            <a href={'#scenes/'+row.id+'/assignments/'+encodeURIComponent(f.id)}>{line.text}</a>
          {/if}
        {/each}
        {#if !lines.length && !session}<a href={'#scenes/'+row.id+'/assignments/'+encodeURIComponent(f.id)}>Open assignment</a>{/if}
        {#if !session && open}<button onclick={()=>open?.(f.id)}>Edit assignment</button>{/if}
        {#if session && sig}
          {#if check && !check.ok}
            {#each check.issues.filter(i=>i.path.includes('assignments') && i.path[2]===index) as issue}
              <Notice kind="error" message={(messages[issue.code]??issue.code)+' · '+(issue.path.slice(3).join(' ')||title)}/>
            {/each}
          {/if}
          {#if current===f.id}
            <p>{sig.repeatable?'Repeatable event':'One fact per role combination'} · {sig.intervalPolicy==='forbidden'?'No timing allowed':'Times in seconds'}</p>
            {#if sig.slots.length>1 && !sig.allowSameEntityAcrossSlots}
              <small>Use distinct {sig.distinctBy==='character'?'characters':'participants'} across roles.</small>
            {/if}
            {#each sig.slots as slot}
              {@const refs=f.slots[slot.id]??[]}
              {@const available=entities.options.filter(o=>slot.allowedTypes.includes(o.ref.type))}
              <h3>{slot.label} · {refs.length} selected</h3>
              <small>{slot.min}–{slot.max??'∞'} · {slot.allowedTypes.join(', ')}{slot.max===1?'':slot.ordered?' · Ordered':' · Unordered'}{slot.max!==1 && !slot.allowDuplicates?' · No duplicates':''}{slot.exclusiveGroup?' · Exclusive '+slot.exclusiveGroup:''}</small>
              {#each slot.max===1 || slot.ordered || slot.allowDuplicates ? refs : [] as ref,i}
                <div class="row">
                  <span>{entities.label(ref)}</span>
                  {#if slot.ordered && i}
                    <button onclick={()=>refs.splice(i-1,2,ref,refs[i-1])}>Move up</button>
                  {/if}
                  <button aria-label={'Remove '+slot.label+' '+(i+1)} onclick={()=>refs.splice(i,1)}>Remove</button>
                </div>
              {/each}
              {#if slot.max!==1}
                <fieldset>
                  <legend>Choose {slot.label} · {refs.length} / {slot.max??'∞'}</legend>
                  {#each available as option}
                    {@const at=refs.findIndex(r=>r.id===option.ref.id && r.type===option.ref.type)}
                    {@const full=slot.max!==null && refs.length>=slot.max}
                    {#if slot.allowDuplicates}
                      <button disabled={full} onclick={()=>f.slots[slot.id]=[...refs,{...option.ref}]}>Add {option.label}</button>
                    {:else}
                      <label class="choice">
                        <input type="checkbox" checked={at!==-1} disabled={full && at===-1}
                          onchange={e=>{
                            if(e.currentTarget.checked) f.slots[slot.id]=[...refs,{...option.ref}]
                            else refs.splice(at,1)
                          }}/>
                        {option.label}
                      </label>
                    {/if}
                  {:else}<p>No eligible participants</p>{/each}
                </fieldset>
              {:else if !refs.length}
                <select aria-label={'Add '+slot.label} disabled={!available.length} onchange={e=>{
                  const option=available[e.currentTarget.selectedIndex-1]
                  if(option) f.slots[slot.id]=[...refs,{...option.ref}]
                  e.currentTarget.selectedIndex=0
                }}>
                  <option disabled selected>{available.length?'Choose '+slot.label:'No eligible participants'}</option>
                  {#each available as o}<option>{o.label}</option>{/each}
                </select>
              {/if}
            {/each}
            {#if sig.intervalPolicy!=='forbidden'}
              <label>Timing · {sig.intervalPolicy}
                <select value={timingOf(f)} onchange={e=>{
                  f.timing=e.currentTarget.value as typeof f.timing
                  if(f.timing!=='ranges') f.intervals=[]
                }}>
                  <option value="unknown">Unknown</option><option value="whole-file">Whole file</option><option value="ranges">Ranges</option>
                </select>
              </label>
              {#each f.intervals as range,i}
                <div class="row">
                  <label>Start (s)<input type="number" step="any" min="0" bind:value={range.start}/></label>
                  <label>End (s)<input type="number" step="any" min="0" bind:value={range.end}/></label>
                  <button onclick={()=>f.intervals.splice(i,1)}>Remove range</button>
                </div>
              {/each}
              <button onclick={()=>{f.timing='ranges';f.intervals.push({start:f.intervals.at(-1)?.end??0,end:0})}}>Add range</button>
            {/if}
            {#if f.status==='draft'}<button onclick={()=>f.status='confirmed'}>Confirm assignment</button>{/if}
            <button onclick={()=>session!.draft.assignments.splice(index,1)}>Remove assignment</button>
          {:else}<button onclick={()=>active=f.id}>Edit assignment</button>{/if}
        {/if}
      </article>
    {:else}<p>No relationships yet.</p>{/each}
  {/if}
</div>
<style>
  fieldset {margin:8px 0;min-width:0;border:1px solid var(--line);padding:8px 12px}
  legend {padding:0 4px;color:var(--sub)}
  .choice {display:flex;align-items:center;gap:8px;min-height:32px;margin:0}
  .choice input {width:auto;margin:0}
  article {scroll-margin-top:calc(var(--bar) + 12px);border-top:1px solid var(--line);margin-top:12px;padding:12px 0;overflow-wrap:anywhere}
  article:focus {outline:2px solid var(--accent);outline-offset:2px}
  small,label,a,select,input,.line {display:block;margin:4px 0 8px}
  small {color:var(--sub)}
  select,input {width:100%;min-width:0}
  .row {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .row label,.row span {flex:1 1 88px;min-width:0}
  a,.line {color:var(--accent);text-align:left;white-space:normal}
  h3,p {font-size:14px;margin:8px 0}
</style>
