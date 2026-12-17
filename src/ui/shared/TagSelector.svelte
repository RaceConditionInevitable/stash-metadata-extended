<script lang="ts">
  import TagChip from './TagChip.svelte'
  let {label,options,selected=$bindable([])}:{
    label:string,options:{id:string,label:string,disabled?:boolean}[],selected?:string[]
  } = $props()
  function toggle(id:string) {
    selected = selected.includes(id) ? selected.filter(value=>value!==id) : [...selected,id]
  }
</script>

<fieldset>
  <legend>{label}</legend>
  {#each options as option (option.id)}
    <TagChip label={option.label} pressed={selected.includes(option.id)} disabled={option.disabled}
      toggle={()=>toggle(option.id)}/>
  {/each}
</fieldset>

<style>
  fieldset { border:0; margin:0; padding:0; min-width:0; display:flex; flex-wrap:wrap; gap:.5rem }
  legend { margin-bottom:.45rem; font-weight:600 }
</style>
