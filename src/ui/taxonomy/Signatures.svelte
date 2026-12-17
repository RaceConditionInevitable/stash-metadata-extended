<script lang="ts">
  import { signature, type Signature, type EntityType } from '../../core/model'
  let {values=$bindable()}:{values:Signature[]}=$props()
  const types:EntityType[]=['scene','performer','character','appearance','song','recording','song_usage']
  function template(i:number) {
    return signature.parse({id:'scope'+i,slots:[{id:'target',label:'Target',allowedTypes:['scene'],min:1,max:1}]})
  }
</script>

<h2>Scopes and signatures</h2>
<p>Choose one or more entity types for each named role. Keep existing role IDs stable.</p>
{#each values as sig,i}
  <fieldset>
    <legend>Signature {i+1}</legend>
    <div class="columns">
      <label>Signature ID<input required bind:value={sig.id}/></label>
      <label>Intervals<select bind:value={sig.intervalPolicy}>
        <option>optional</option><option>required</option><option>forbidden</option>
      </select></label>
      <label>Distinct by<select bind:value={sig.distinctBy}><option>entity</option><option>character</option></select></label>
    </div>
    <div class="options">
      <label><input type="checkbox" bind:checked={sig.repeatable}/> Repeatable</label>
      <label><input type="checkbox" bind:checked={sig.allowSameEntityAcrossSlots}/> Allow same entity across slots</label>
    </div>
    {#each sig.slots as slot,j}
      <section>
        <div class="columns">
          <label>Slot ID<input required bind:value={slot.id}/></label>
          <label>Slot label<input required bind:value={slot.label}/></label>
          <label>Exclusive group<input value={slot.exclusiveGroup??''}
            oninput={e=>slot.exclusiveGroup=e.currentTarget.value||undefined}/></label>
        </div>
        <fieldset>
          <legend>Allowed types</legend>
          <div class="options">
            {#each types as type}
              <label><input type="checkbox" value={type} bind:group={slot.allowedTypes}/> {type}</label>
            {/each}
          </div>
        </fieldset>
        <div class="columns">
          <label>Minimum<input type="number" min="0" required bind:value={slot.min}/></label>
          <label>Maximum<input type="number" min="1" disabled={slot.max===null} required
            value={slot.max??''} oninput={e=>slot.max=e.currentTarget.valueAsNumber}/></label>
          <label class="check"><input type="checkbox" checked={slot.max===null}
            onchange={e=>slot.max=e.currentTarget.checked?null:Math.max(1,slot.min)}/> Unlimited</label>
        </div>
        <div class="options">
          <label><input type="checkbox" bind:checked={slot.ordered}/> Ordered</label>
          <label><input type="checkbox" bind:checked={slot.allowDuplicates}/> Allow duplicates</label>
          <button type="button" disabled={sig.slots.length===1} onclick={()=>sig.slots.splice(j,1)}>Remove slot</button>
        </div>
      </section>
    {/each}
    <div class="options">
      <button type="button" onclick={()=>sig.slots.push({...template(1).slots[0],id:'role'+(sig.slots.length+1)})}>Add slot</button>
      <button type="button" disabled={values.length===1} onclick={()=>values.splice(i,1)}>Remove signature</button>
    </div>
  </fieldset>
{/each}
<button type="button" onclick={()=>values.push(template(values.length+1))}>Add signature</button>

<style>
  fieldset,section { display:grid; gap:12px; min-width:0; padding:12px; margin:0; border:1px solid var(--line) }
  section { padding:12px 0; border-width:1px 0 0 }
  .columns { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:8px }
  label { display:grid; gap:4px; min-width:0 }
  .options,.options label,.check { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
  .options { gap:12px }
  p { color:var(--sub); margin:0 }
</style>
