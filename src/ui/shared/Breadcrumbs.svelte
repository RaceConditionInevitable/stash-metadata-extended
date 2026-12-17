<script lang="ts">
  let {ancestors,current}:{ancestors:{label:string,href:string}[],current:string} = $props()
</script>
<nav aria-label="Breadcrumb">
  {#each ancestors as item}
    <a href={item.href.startsWith('#')?item.href:undefined}>{item.label}</a>
    <span aria-hidden="true"> / </span>
  {/each}
  <span aria-current="page">{current}</span>
</nav>
<style>
  nav { color:var(--sub); font-size:.9rem }
  a { color:var(--accent) }
</style>
