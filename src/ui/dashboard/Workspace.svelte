<script lang="ts">
  import Dashboard from './Dashboard.svelte'
  import Queue from './Queue.svelte'
  let {hash,guard}:{hash:string,guard:(value:boolean)=>void}=$props()
  const dashboard=$derived(!hash.startsWith('#queue'))
</script>

{#if dashboard}
  <Dashboard {hash}/>
{:else}
  <Queue {hash} {guard}/>
{/if}
