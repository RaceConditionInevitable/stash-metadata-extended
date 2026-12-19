<script lang="ts">
  import {detailId} from '../../plugin/routes'
  import Browser from './Browser.svelte'
  import Detail from './Detail.svelte'
  let {hash,guard=()=>{}}:{hash:string,guard?:(value:boolean)=>void}=$props()
  const id=$derived(detailId(hash,'#scenes'))
</script>
{#if id===undefined}<Browser/>{:else}<Detail {id} {guard}/>{/if}
