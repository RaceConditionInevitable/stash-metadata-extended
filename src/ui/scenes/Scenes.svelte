<script lang="ts">
  import {detailId} from '../../plugin/routes'
  import Browser from './Browser.svelte'
  import Detail from './Detail.svelte'
  let {hash}:{hash:string}=$props()
  const id=$derived(detailId(hash,'#scenes'))
</script>
{#if id===undefined}<Browser/>{:else}<Detail {id}/>{/if}
