<script lang="ts">
  import type { Category } from '../../core/taxonomy'
  let {categories,parent=false,primary=$bindable(),secondary=$bindable()}:{
    categories:Category[],parent?:boolean,primary:string|null,secondary:string[]
  }=$props()
  const label=$derived(parent?'parent':'category')
  const rows=$derived(categories.filter(c=>c.kind===(parent?'branch':'leaf')))
</script>

<label>Primary {label}
  <select bind:value={primary}>
    <option value={null}>{parent?'Root':'Unclassified'}</option>
    {#each rows as row (row.id)}
      <option value={row.id}>{row.label} · {row.id.slice(0,8)}</option>
    {/each}
  </select>
</label>
{#if rows.length}
  <fieldset>
    <legend>Secondary {parent?'parents':'categories'}</legend>
    {#each rows as row (row.id)}
      <label class="choice">
        <input type="checkbox" value={row.id} bind:group={secondary}/>
        {row.label} <small>{row.id.slice(0,8)}</small>
      </label>
    {/each}
  </fieldset>
{/if}
<style>
  label { display:grid; gap:4px }
  fieldset { display:grid; gap:4px; max-height:172px; overflow:auto; min-width:0; margin:0; border:1px solid var(--line) }
  .choice { display:flex; gap:8px; align-items:center; padding:4px }
  small { color:var(--sub) }
</style>
