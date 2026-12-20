<script lang="ts">
  let {ancestors,current}:{ancestors:{label:string,href:string,back?:boolean|(()=>void)}[],current:string} = $props()
</script>
<nav aria-label="Breadcrumb">
  {#each ancestors as item}
    <a onclick={event=>{
      if(item.back && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey){
        event.preventDefault()
        if(typeof item.back==='function') item.back()
        else history.back()
      }
    }} href={item.href.startsWith('#')?item.href:undefined}>{item.label}</a>
    <span aria-hidden="true"> / </span>
  {/each}
  <span aria-current="page">{current}</span>
</nav>
<style>
  nav { color:var(--sub); font-size:.9rem }
  a { color:var(--accent) }
</style>
