<script lang="ts">
  import {detailId,workflow} from '../../plugin/routes'
  import Browser from './Browser.svelte'
  import Detail from './Detail.svelte'
  let {hash,guard=()=>{}}:{hash:string,guard?:(value:boolean)=>void}=$props()
  const parts=$derived(hash.split('/assignments/'))
  const fact=$derived(parts.length===2?detailId('/'+parts[1],''):undefined)
  const route=$derived(workflow(hash))
  const guided=$derived(hash.startsWith('#guided-tagger'))
  const id=$derived(route?.id??detailId(fact?parts[0]:hash,guided?'#guided-tagger':'#scenes'))
</script>
{#if id===undefined}<Browser {guided}/>{:else}<Detail {id} mode={route?.mode} {guard} focusId={fact??undefined}/>{/if}
