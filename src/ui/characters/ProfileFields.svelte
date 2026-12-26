<script lang="ts">
  import type {ProfileFields} from '../../adapters/stash/performers'
  import {normalizeGender} from '../../core/gender'
  import Field from '../shared/Field.svelte'
  import GenderField from '../shared/GenderField.svelte'
  let {value=$bindable()}:{value:ProfileFields}=$props()
</script>
<Field label="Global name" bind:value={value.name} required/>
<GenderField label="Global gender" value={value.gender??undefined} allowUnknown
  change={next=>value.gender=normalizeGender(next)??null}/>
<label>Aliases (one per line)
  <textarea rows="3" value={value.alias_list.join('\n')} oninput={event=>value.alias_list=event.currentTarget.value.split('\n')}></textarea>
</label>
<label>Global description<textarea rows="4" bind:value={value.details}></textarea></label>
<style>
  label{display:grid;gap:4px;color:var(--sub)}
</style>
