<script lang="ts">
  import {genders,normalizeGender} from '../../core/gender'
  import type {GenderEnum} from '../../adapters/stash/generated'
  let {value,change,label='Gender',allowUnknown=false}:{value?:string,change:(value:string)=>void,label?:string,allowUnknown?:boolean}=$props()
  const labels:Record<GenderEnum,string>=genders
</script>
<label class="smx-field">
  <span class="smx-label">{label}</span>
  <select aria-label={label} value={normalizeGender(value)??''} onchange={event=>change(event.currentTarget.value)}>
    <option value="">{allowUnknown?'Not recorded':'Choose gender…'}</option>
    {#each Object.entries(labels) as [id,name]}<option value={id}>{name}</option>{/each}
  </select>
</label>
