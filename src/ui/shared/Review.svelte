<script lang="ts">
  let {changes}:{changes:{label:string,before:string,after:string,conflict?:boolean}[]} = $props()
</script>

<dl>
  {#each changes as change}
    <dt>{change.label}</dt>
    <dd><del>{change.before}</del> → <ins>{change.after}</ins>
      {#if change.conflict}<strong>Conflict</strong>{/if}
    </dd>
  {/each}
</dl>

<style>
  dl { margin:.5rem 0 }
  dt { color:var(--sub); font-size:.88rem }
  dd { margin:0 0 .75rem; overflow-wrap:anywhere }
  del { color:var(--sub) }
  ins { color:var(--accent); text-decoration:none }
  strong { margin-left:.5rem; color:var(--danger) }
</style>
