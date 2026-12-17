<script lang="ts">
  import { catalog,image } from './catalog'
  let {value=$bindable(),mapping=false}:{value:string|null,mapping?:boolean}=$props()
</script>
<label>
  {mapping?'Catalog mapping':'Artwork'}
  <select bind:value>
    <option value={null}>{mapping?'Unmapped':'No override'}</option>
    {#each catalog as row (row.key)}
      <option value={row.key}>{row.displayName} · {row.key}</option>
    {/each}
  </select>
</label>
{#if image(value)}
  <img src={image(value)} alt={mapping?'Mapped catalog icon':'Artwork preview'} width="100" height="100"/>
{/if}
<style>
  label { display:grid; gap:4px; min-width:0 }
  select { width:100% }
  img { display:block }
</style>
