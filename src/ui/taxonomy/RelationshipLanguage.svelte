<script lang="ts">
  import {untrack} from 'svelte'
  import type {EntityRef,Signature} from '../../core/model'
  import {assignmentDescription,refKey,validTemplate} from '../../core/relationships'
  import {validateDomain} from '../../core/validate'
  import SlotEditor from '../shared/SlotEditor.svelte'
  import TemplateEditor from './TemplateEditor.svelte'
  import {sampleAssignment} from './sampleAssignment'

  let {signature,tag,editing=true}:{signature:Signature,tag:string,editing?:boolean}=$props()
  const sample=$derived(sampleAssignment(signature,tag))
  let slots=$state<Record<string,EntityRef[]>>(untrack(()=>structuredClone(sample.assignment.slots)))
  let subjects=$state<Record<string,string>>({})
  const assignment=$derived({...sample.assignment,slots})
  const check=$derived(validateDomain({...sample.scene,assignments:[assignment]},sample.context))
  const roles=$derived(new Set(signature.slots.map(slot=>slot.id)))
  const tokens=$derived([{label:'Tag name',token:'{smx:tag}'},
    ...signature.slots.map(s=>({label:s.label+' list',token:'{smx:role:'+s.id+'}'}))])
  const subjectTokens=[{label:'Current participant',token:'{smx:subject}'},{label:'Same-slot peers',token:'{smx:peers}'}]
  const orphaned=$derived([...new Set([...Object.keys(signature.roleDescriptions??{}),...Object.keys(signature.perspectiveTemplates)])].filter(id=>!roles.has(id)))
  const messages:Record<string,string>={cardinality:'Participant count is outside this slot’s bounds.',
    'wrong-type':'This slot does not accept that entity type.','duplicate-in-slot':'Duplicate participant in this slot.',
    'opposite-roles':'This participant is already in another slot.','dangling-reference':'This participant is unavailable.'}
  const issues=$derived(check.ok?[]:check.issues.flatMap(issue=>issue.path[3]==='slots'&&typeof issue.path[4]==='string'?
    [{slotId:issue.path[4],message:messages[issue.code]??issue.code}]:[]))

  function label(ref:EntityRef){return sample.candidates.find(c=>refKey(c.ref)===refKey(ref))?.label??ref.type.replaceAll('_',' ')}
  function subject(slotId:string){
    const members=slots[slotId]??[]
    const selected=members.find(ref=>refKey(ref)===subjects[slotId])??members[0]
    return selected?{slotId,subject:selected}:undefined
  }
  function perspective(slotId:string,value:string){
    if(value.trim()) signature.roleDescriptions={...signature.roleDescriptions,[slotId]:value}
    else if(signature.roleDescriptions) delete signature.roleDescriptions[slotId]
  }
</script>

<h2>Assignment language</h2>
<p>Describe the same assignment from the scene or from a participant’s role. Empty perspectives use the existing legacy wording or the default.</p>
<section class="sample" aria-label="Sample assignment">
  <div class="row"><h3>Sample assignment</h3><span class="space"></span>
    {#if editing}<button onclick={()=>{slots=structuredClone(sample.assignment.slots);subjects={}}}>Reset sample</button>{/if}
  </div>
  <small>Preview only. Membership and selected perspectives are independent in each slot.</small>
  <SlotEditor compact {signature} {slots} candidates={sample.candidates} {issues} readonly={!editing}
    change={(slotId,refs)=>slots[slotId]=refs}/>
</section>
<TemplateEditor label="Default description" value={signature.descriptionTemplate} {tokens} {roles} readonly={!editing}
  change={value=>signature.descriptionTemplate=value.trim()?value:undefined}
  preview={assignmentDescription(assignment,signature,tag,label)} fallback="Uses the tag and role summary"/>

{#each signature.slots as slot}
  {@const active=subject(slot.id)}
  <TemplateEditor label={slot.label+' perspective'} value={signature.roleDescriptions?.[slot.id]} tokens={[...tokens,...subjectTokens]}
    {roles} perspective readonly={!editing} change={value=>perspective(slot.id,value)}
    preview={active?assignmentDescription(assignment,signature,tag,label,active):'Select a sample participant in this role to preview.'}
    fallback={signature.perspectiveTemplates[slot.id]?'Uses legacy inverse wording':'Uses the default description'}>
    {#snippet controls()}
      {#if (slots[slot.id]?.length??0)>1}
        <label>Preview from <select aria-label={'Preview from '+slot.label} value={active?refKey(active.subject):''}
          onchange={e=>subjects[slot.id]=e.currentTarget.value}>
          {#each [...new Map(slots[slot.id].map(ref=>[refKey(ref),ref])).values()] as ref}
            <option value={refKey(ref)}>{label(ref)}</option>
          {/each}
        </select></label>
      {/if}
    {/snippet}
  </TemplateEditor>
{/each}

{#if Object.keys(signature.perspectiveTemplates).length||orphaned.length}
  <details>
    <summary>Legacy inverse wording and removed roles</summary>
    <p>Legacy placeholders keep their original meaning. Use the namespaced placeholders above for new descriptions.</p>
    {#each signature.slots.filter(s=>signature.perspectiveTemplates[s.id]) as slot}
      {#if editing}
        <label class="legacy">{slot.label} legacy template <input value={signature.perspectiveTemplates[slot.id]}
          oninput={e=>{const value=e.currentTarget.value;if(value.trim())signature.perspectiveTemplates[slot.id]=value}}/></label>
      {:else}<p><strong>{slot.label}</strong> · {signature.perspectiveTemplates[slot.id]}</p>{/if}
      {#if !validTemplate(signature.perspectiveTemplates[slot.id],roles)}<p class="error">Repair the legacy placeholders for {slot.label} before saving.</p>{/if}
      {#if editing}<button onclick={()=>delete signature.perspectiveTemplates[slot.id]}>Remove legacy wording for {slot.label}</button>{/if}
    {/each}
    {#each orphaned as id}
      <p class="error">Wording still references the removed role {id}.</p>
      {#if editing}<button onclick={()=>{delete signature.perspectiveTemplates[id];if(signature.roleDescriptions)delete signature.roleDescriptions[id]}}>Remove wording for {id}</button>{/if}
    {/each}
  </details>
{/if}

<style>
  h2,h3,p{margin:0 0 6px}h2{font-size:17px}h3{font-size:14px}small,p{color:var(--sub)}
  .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.space{flex:1}
  .sample{border-top:1px solid var(--line);padding-top:8px;margin-top:12px}
  label{font-size:13px;color:var(--sub)}label.legacy{display:grid;gap:4px;margin:6px 0}
  details{margin-top:12px;padding-top:8px;border-top:1px solid var(--line)}summary{cursor:pointer}
  .error{color:var(--danger)}
</style>
