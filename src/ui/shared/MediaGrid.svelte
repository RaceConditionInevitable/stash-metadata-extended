<script lang="ts">
  import type { Snippet } from 'svelte'
  let {size,list=false,children}:{size:number,list?:boolean,children:Snippet}=$props()
</script>

<div class:list class:small={size<=180} style:--target={size+'px'}>
  {@render children()}
</div>

<style>
  div { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--target)),1fr)); gap:var(--gap) }
  .list { grid-template-columns:minmax(0,1fr); gap:0 }
  @media(max-width:500px) {
    .small:not(.list) { grid-template-columns:repeat(auto-fill,minmax(min(46%,var(--target)),1fr)) }
  }
</style>
