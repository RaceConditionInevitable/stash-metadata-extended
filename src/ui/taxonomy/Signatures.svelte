<script lang="ts" module>
  export const signaturePresets=['Simple','Group','Relationship','Custom'] as const
  export type SignaturePreset=typeof signaturePresets[number]
</script>

<script lang="ts">
  import {signature,type Signature,type EntityType,type Slot} from '../../core/model'
  import Confirm from '../shared/Confirm.svelte'
  import {entityTypeChoice,entityTypeChoicesFor,entityTypeLabel} from './signatureHelpers'

  let {values=$bindable(),selected=$bindable(0),editing=true,preset=$bindable<SignaturePreset>('Simple'),onremoved}:{
    values:Signature[],selected?:number,editing?:boolean,preset?:SignaturePreset,onremoved?:(removed:number,fallback:number)=>void
  }=$props()
  let add:Confirm, remove:Confirm
  const current=$derived(values[selected]??values[0])

  function key(prefix:string,taken:string[]){
    let number=1
    while(taken.includes(prefix+number)) number++
    return prefix+number
  }
  export function openAdd(){add.show()}
  function role(id:string,label:string,entity:EntityType,min=1,max:number|null=1){
    return {id,label,allowedTypes:[entity],min,max}
  }
  function changeType(slot:Slot,value:string){
    const choice=entityTypeChoicesFor(slot.allowedTypes).find(item=>item.value===value)
    if(choice)slot.allowedTypes=[...choice.types]
  }
  function removeCurrent(){
    const removed=selected
    values.splice(removed,1)
    selected=Math.max(0,removed-1)
    onremoved?.(removed,selected)
  }
  function create(){
    const slots=preset==='Group'?[role('participants','Participants','character',2,null)]:
      preset==='Relationship'?[role('actor','Actor','character'),role('target','Target','character')]:
      preset==='Custom'?[role('role1','Role 1','character'),role('role2','Role 2','character'),role('role3','Role 3','appearance',0,null)]:
      [role('target','Target','scene')]
    values.push(signature.parse({id:key('scope',values.map(s=>s.id)),slots}))
    selected=values.length-1
  }
  function addSlot(sig:Signature){
    const id=key('role',sig.slots.map(s=>s.id))
    sig.slots.push({...role(id,'New role','character'),ordered:false,allowDuplicates:false})
  }
  function bounds(slot:Slot){
    return slot.min===slot.max?String(slot.min):`${slot.min}–${slot.max??'∞'}`
  }
</script>

{#if current}
  <h2>Assignment structure</h2>
  <div class="roles" class:pair={current.slots.length===2}>
    {#each current.slots as slot,i}
      {#if i===1&&current.slots.length===2}<span class="arrow" aria-hidden="true">→</span>{/if}
      <section class="role">
        <div class="row"><strong>{slot.label}</strong><span class="space"></span><b class="bounds" title="Cardinality">{bounds(slot)}</b></div>
        <small>Slot {i+1} · {slot.id}</small>
        <div class="types">{entityTypeLabel(slot.allowedTypes)}</div>
        {#if editing}
          <details>
            <summary>Edit role</summary>
            <label>Role name <input required bind:value={slot.label}/></label>
            <label>Eligible entity type
              <select aria-label="Eligible entity type" value={entityTypeChoice(slot.allowedTypes)}
                onchange={e=>changeType(slot,e.currentTarget.value)}>
                {#each entityTypeChoicesFor(slot.allowedTypes) as choice (choice.value)}
                  <option value={choice.value}>{choice.label}</option>
                {/each}
              </select>
            </label>
            <div class="limits">
              <label>Minimum <input type="number" min="0" required bind:value={slot.min}/></label>
              <label>Maximum <input type="number" min="1" disabled={slot.max===null} required
                value={slot.max??''} oninput={e=>slot.max=e.currentTarget.valueAsNumber}/></label>
              <label class="check"><input type="checkbox" checked={slot.max===null}
                onchange={e=>slot.max=e.currentTarget.checked?null:Math.max(1,slot.min)}/> Unlimited</label>
            </div>
            <details class="advanced">
              <summary>Advanced role constraints</summary>
              <label>Slot ID <input required pattern="[A-Za-z][A-Za-z0-9_\\-]*" bind:value={slot.id}/></label>
              <label>Exclusive group <input value={slot.exclusiveGroup??''} oninput={e=>slot.exclusiveGroup=e.currentTarget.value||undefined}/></label>
              <div class="row">
                <label class="check"><input type="checkbox" bind:checked={slot.ordered}/> Ordered</label>
                <label class="check"><input type="checkbox" bind:checked={slot.allowDuplicates}/> Allow duplicates</label>
              </div>
              <button disabled={current.slots.length===1} onclick={()=>current.slots.splice(i,1)}>Remove slot</button>
            </details>
          </details>
        {/if}
      </section>
    {/each}
  </div>
  {#if editing}
    <button onclick={()=>addSlot(current)}>+ Slot</button>
    <details class="advanced">
      <summary>Advanced signature constraints</summary>
      <div class="limits">
        <label>Signature ID <input required bind:value={current.id}/></label>
        <label>Intervals <select bind:value={current.intervalPolicy}><option>optional</option><option>required</option><option>forbidden</option></select></label>
        <label>Distinct by <select bind:value={current.distinctBy}><option>entity</option><option>character</option></select></label>
      </div>
      <div class="row">
        <label class="check"><input type="checkbox" bind:checked={current.repeatable}/> Repeatable</label>
        <label class="check"><input type="checkbox" bind:checked={current.allowSameEntityAcrossSlots}/> Allow same entity across slots</label>
        <button disabled={values.length===1} onclick={()=>remove.show()}>Remove signature</button>
      </div>
    </details>
  {/if}
{/if}

<Confirm bind:this={add} title="Add assignment signature" action="Add signature" confirm={create}>
  <p>Choose a starting configuration. Every slot remains editable.</p>
  <div class="row">{#each signaturePresets as p}<button type="button" aria-pressed={preset===p} onclick={()=>preset=p}>{p}</button>{/each}</div>
</Confirm>
<Confirm bind:this={remove} title="Remove signature from draft?" action="Remove signature" confirm={removeCurrent}>
  <p>Review will check saved scene assignments and rule references before this can be saved.</p>
</Confirm>

<style>
  h2{font-size:17px;margin:0}small,.types{color:var(--sub)}
  .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.space{flex:1}
  .roles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px;margin:10px 0}
  .roles.pair{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}
  .arrow{color:var(--accent);font-size:21px;align-self:start;margin:12px 0}
  .role{border:1px dashed var(--edge);background:var(--panel);padding:8px;min-width:0}
  .bounds{color:var(--accent);font-size:13px;font-variant-numeric:tabular-nums}
  .types{margin-top:4px}
  details{margin-top:8px;border-top:1px solid var(--line);padding-top:6px}
  summary{cursor:pointer}label{display:grid;gap:4px}
  .check{display:flex;align-items:center}
  .limits{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(105px,100%),1fr));align-items:end;gap:8px;margin:8px 0}
  .advanced{margin:10px 0;max-width:760px}.advanced>label{margin-top:6px}
  @media(max-width:620px){.roles.pair{grid-template-columns:minmax(0,1fr)}.arrow{display:none}}
</style>
