<script lang="ts">
  let {changes}:{changes:{label:string,before:string,after:string,conflict?:boolean}[]} = $props()
</script>

{#if changes.length}
<dl class="review">
  {#each changes as change}
    <dt>{change.label}</dt>
    <dd><del>{change.before}</del> → <ins>{change.after}</ins>
      {#if change.conflict}<strong>Conflict</strong>{/if}
    </dd>
  {/each}
</dl>
{:else}
<p class="smx-meta empty">No changes staged.</p>
{/if}

<style>
  .review { margin:var(--space-2) 0 }
  dt { color:var(--sub); font-size:var(--text-meta); line-height:var(--leading-meta) }
  dd { margin:0 0 var(--space-3); overflow-wrap:anywhere }
  del { color:var(--sub) }
  ins { color:var(--accent); text-decoration:none }
  strong { margin-left:var(--space-2); color:var(--danger) }
  .empty { margin:var(--space-2) 0 }
</style>
