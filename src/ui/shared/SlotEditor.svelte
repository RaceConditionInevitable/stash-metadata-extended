<script lang="ts">
  import type {Snippet} from 'svelte'
  import type {SlotEditorProps} from './editing'
  import type {EntityRef} from '../../core/model'
  import {refKey} from '../../core/relationships'
  import Picture from '../taxonomy/Picture.svelte'
  import {entityTypeLabel} from '../taxonomy/signatureHelpers'
  let {signature,slots,candidates,issues,change,inspect,preview,compact=false,readonly=false}:SlotEditorProps & {
    preview?:Snippet;inspect?:(slotId:string,ref:EntityRef)=>void;compact?:boolean;readonly?:boolean
  }=$props()
  let selected=$state('')
  const active=$derived(signature.slots.find(s=>s.id===selected)??signature.slots[0])
  const refs=$derived(slots[active.id]??[])
  const available=$derived(candidates.filter(c=>active.allowedTypes.includes(c.ref.type)))
  const full=$derived(active.max!==null&&refs.length>=active.max)
  function canSwap(){
    if(signature.slots.length!==2)return false
    const [a,b]=signature.slots
    const fits=(slot:typeof a,members:readonly EntityRef[])=>members.length>=slot.min&&(slot.max===null||members.length<=slot.max)&&members.every(r=>slot.allowedTypes.includes(r.type))
    return fits(a,slots[b.id]??[])&&fits(b,slots[a.id]??[])
  }
  function swap(){
    const [a,b]=signature.slots
    const left=[...slots[a.id]??[]],right=[...slots[b.id]??[]]
    change(a.id,right);change(b.id,left)
  }
  function candidateName(option:SlotEditorProps['candidates'][number]){return available.some(other=>other.ref.type!==option.ref.type&&other.label===option.label)?option.label+' · '+option.ref.type:option.label}
  function candidate(ref:EntityRef){return candidates.find(c=>refKey(c.ref)===refKey(ref))}
  function label(ref:EntityRef){return candidate(ref)?.label??ref.type+' #'+ref.id}
  function fallback(ref:EntityRef){return candidate(ref)?.fallback??{kind: ref.type==='character'||ref.type==='appearance'||ref.type==='performer'?'character' as const:'tag' as const,id:refKey(ref)}}
  function choose(slotId:string,ref:EntityRef,replace=false,duplicate=false) {
    const members=slots[slotId]??[]
    const index=members.findIndex(r=>refKey(r)===refKey(ref))
    if(index>=0&&!duplicate) change(slotId,members.filter((_,i)=>i!==index))
    else {
      change(slotId,replace?[ref]:[...members,ref])
      inspect?.(slotId,ref)
    }
  }
</script>
{#if compact}
<div class="roles compact" class:pair={signature.slots.length===2}>
  {#each signature.slots as slot,i}
    {@const members=slots[slot.id]??[]}
    {#if i===1&&signature.slots.length===2}<span class="arrow" aria-hidden="true">→</span>{/if}
    <section aria-label={slot.label+' sample slot'}>
      <strong>{slot.label}</strong><small class:valid={!issues.some(issue=>issue.slotId===slot.id)}>{members.length} / {slot.min}–{slot.max??'∞'}</small>
      {#if readonly}
        <div class="compact-options static">
          {#each members as ref}<span class="sample-pick">{label(ref)}</span>{:else}<small>Empty</small>{/each}
        </div>
      {:else}
        <div class="compact-options">
          {#each candidates.filter(c=>slot.allowedTypes.includes(c.ref.type)) as option (refKey(option.ref))}
            {@const included=members.some(r=>refKey(r)===refKey(option.ref))}
            <button type="button" aria-pressed={included} disabled={slot.max!==null&&slot.max!==1&&members.length>=slot.max&&(!included||slot.allowDuplicates)}
              onclick={()=>choose(slot.id,option.ref,slot.max===1,slot.allowDuplicates&&slot.max!==1)}>{option.label}</button>
          {:else}<small>No eligible sample participants</small>{/each}
        </div>
        {#if members.length && (slot.ordered||slot.allowDuplicates)}
          <div class="compact-options"><small>Selected:</small>
            {#each members as ref,i}
              {#if slot.ordered&&i>0}<button aria-label={'Move '+label(ref)+' up in '+slot.label} onclick={()=>{const next=[...members];next.splice(i-1,2,ref,members[i-1]);change(slot.id,next)}}>↑</button>{/if}
              <button type="button" aria-label={'Remove '+label(ref)+' from '+slot.label+' ('+(i+1)+')'}
                onclick={()=>change(slot.id,members.filter((_,j)=>j!==i))}>{label(ref)} ×</button>
            {/each}
          </div>
        {:else if members.length}
          <small>{members.map(label).join(', ')}</small>
        {/if}
      {/if}
      {#each issues.filter(issue=>issue.slotId===slot.id) as issue}<small class="issue">{issue.message}</small>{/each}
    </section>
  {/each}
</div>
{:else}
<div class="roles">
  {#each signature.slots as slot (slot.id)}
    {@const members=slots[slot.id]??[]}
    <section class:active={active.id===slot.id}>
      <button class="role-title" aria-pressed={active.id===slot.id} onclick={()=>selected=slot.id}><strong>{slot.label}</strong><small>{members.length} / {slot.min}–{slot.max??'∞'}</small></button>
      <div class="members">
        {#each members as ref,i}
          <div class="member">
            <button class="portrait" onclick={()=>{selected=slot.id;inspect?.(slot.id,ref)}}><Picture src={candidate(ref)?.image} fallback={fallback(ref)}/><span>{label(ref)}</span></button>
            <div class="member-actions">
              {#if slot.ordered&&i>0}<button aria-label="Move up" onclick={()=>{const next=[...members];next.splice(i-1,2,ref,members[i-1]);change(slot.id,next)}}>↑</button>{/if}
              <button aria-label={'Remove '+slot.label+' '+(i+1)} onclick={()=>change(slot.id,members.filter((_,j)=>j!==i))}>×</button>
            </div>
          </div>
        {:else}<button class="empty" onclick={()=>selected=slot.id}>Select {slot.label.toLowerCase()}</button>{/each}
      </div>
      {#each issues.filter(i=>i.slotId===slot.id) as issue}<small class="issue" role="status">{issue.message}</small>{/each}
    </section>
  {/each}
</div>
<fieldset>
  <legend>Choose {active.label} · {refs.length} / {active.max??'∞'}</legend>
  <small>{entityTypeLabel(active.allowedTypes)}{active.ordered?' · Ordered':''}{active.allowDuplicates?' · Duplicates allowed':''}{active.exclusiveGroup?' · Exclusive '+active.exclusiveGroup:''}</small>
  {#if active.max===1&&full}<small>Remove the selected participant to choose another.</small>{:else}
  <div class="candidates">
    {#each available as option (refKey(option.ref))}
      {@const at=refs.findIndex(r=>refKey(r)===refKey(option.ref))}
      {#if active.max===1||active.allowDuplicates}
        <button class="portrait" disabled={full} onclick={()=>{change(active.id,[...refs,option.ref]);inspect?.(active.id,option.ref)}} aria-label={'Add '+candidateName(option)}><Picture src={option.image} fallback={fallback(option.ref)}/><span>{candidateName(option)}</span></button>
      {:else}
        <button class="portrait" role="checkbox" aria-label={candidateName(option)} aria-checked={at!==-1} disabled={full&&at===-1}
          onclick={()=>{change(active.id,at===-1?[...refs,option.ref]:refs.filter((_,i)=>i!==at));if(at===-1)inspect?.(active.id,option.ref)}}>
          <Picture src={option.image} fallback={fallback(option.ref)}/><span>{at!==-1?'✓ ':''}{candidateName(option)}</span>
        </button>
      {/if}
    {:else}<p>No eligible participants</p>{/each}
  </div>
  {/if}
</fieldset>
{#if signature.slots.length===2}<button disabled={!canSwap()} onclick={swap}>Swap roles</button>{/if}
{/if}
{@render preview?.()}
<style>
  .roles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px;margin:8px 0}
  section{min-width:0;border:1px solid var(--line);padding:6px;background:var(--raised)}
  section.active{border-color:var(--accent)}
  .role-title{display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;text-align:left;white-space:normal}
  small,legend{color:var(--sub)}
  fieldset{margin:8px 0;padding:8px;border:1px solid var(--line);min-width:0}
  .members,.candidates{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,90px),1fr));gap:6px;margin-top:6px}
  .members{grid-template-columns:repeat(auto-fit,minmax(min(100%,90px),1fr))}
  .member{position:relative;min-width:0;max-width:112px}
  .member-actions{position:absolute;top:3px;right:3px;display:flex;gap:2px}.member-actions button{min-width:28px;padding:2px;background:var(--panel)}
  .portrait{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;width:100%;min-width:0;text-align:left;white-space:normal;overflow-wrap:anywhere;padding:4px;font-size:12px}
  .portrait[aria-checked=true]{border-color:var(--accent);background:var(--active)}
  .portrait :global(img){min-width:0;max-width:100%;height:100%;aspect-ratio:1;object-fit:contain}.portrait :global(span){min-width:0;max-width:100%}
  .empty{min-height:84px;border:1px dashed var(--edge);color:var(--sub);grid-column:1/-1;white-space:normal}
  .issue{display:block;color:var(--danger);margin-top:4px}
  .compact{grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))}
  .compact.pair{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}
  .compact section{background:var(--panel);border-style:dashed;padding:8px}
  .compact small,.compact strong{display:block}.compact small{margin-top:4px}
  .compact small.valid{color:var(--success)}
  .compact-options{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:6px}
  .compact-options button{font-size:12px;padding:3px 6px}
  .sample-pick{padding:3px 7px;border:1px solid var(--line);background:var(--raised);font-size:12px}
  .arrow{color:var(--accent);align-self:center;font-size:21px}
  @media(max-width:620px){.compact.pair{grid-template-columns:minmax(0,1fr)}.arrow{display:none}}
</style>
