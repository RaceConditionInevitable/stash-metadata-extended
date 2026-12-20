<script lang="ts">
  import {frameFor,type Entry} from '../../core/characters'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import Picture from '../taxonomy/Picture.svelte'
  import Card from '../shared/Card.svelte'
  let {entry,open,list=false,select,selected=false}:{
    entry:Entry,open?:()=>void,list?:boolean,select?:()=>void,selected?:boolean
  }=$props()
  const frame=$derived(frameFor(entry))
  const image=$derived(entry.person && !(entry.look && frame)?portrait(entry.person):undefined)
  const count=$derived(entry.variants.length)
  const identity=$derived(entry.person?.name??(entry.character.performerId?'Missing performer':'Unknown'))
  const context=$derived(entry.look?entry.character.label:count+(count===1?' appearance':' appearances'))
  const meta=$derived(context+' · #'+entry.scene+' '+entry.title+' · '+identity)
</script>
<Card variant="character" title={entry.look?.label??entry.character.label}
  {image} {open} {list} {select} {selected} {meta}>
  {#snippet art()}
    {#if frame}<Picture src={frame}/>
    {:else}<span>No portrait</span>{/if}
  {/snippet}
</Card>
