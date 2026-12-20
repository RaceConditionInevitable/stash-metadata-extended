<script lang="ts">
  import {detailId} from '../../plugin/routes'
  import Browser from './Browser.svelte'
  import Detail from './Detail.svelte'
  let {hash,guard=()=>{}}:{hash:string,guard?:(value:boolean)=>void}=$props()
  const parts=$derived(hash.split('/assignments/'))
  const fact=$derived(parts.length===2?detailId('/'+parts[1],''):undefined)
  const id=$derived(detailId(fact?parts[0]:hash,'#scenes'))
</script>
{#if id===undefined}<Browser/>{:else}<Detail {id} {guard} focusId={fact??undefined}/>{/if}
