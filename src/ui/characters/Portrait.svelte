<script lang="ts">
  import {frameFor,type Entry} from '../../core/characters'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import {png,type Upload} from '../../adapters/stash/artwork'
  import Picture from '../taxonomy/Picture.svelte'
  import Card from '../shared/Card.svelte'
  let {entry,open,list=false,select,selected=false,caption,uploads=[]}:{
    caption?:string,uploads?:Upload[],
    entry:Entry,open?:()=>void,list?:boolean,select?:()=>void,selected?:boolean
  }=$props()
  const frame=$derived(frameFor(entry))
  const staged=$derived(uploads.find(u=>u.key===frame))
  const key=$derived(JSON.stringify([entry.scene,entry.character.id,entry.look?.id]))
  const image=$derived(entry.person && !(entry.look && frame)?portrait(entry.person):undefined)
  const count=$derived(entry.variants.length)
  const identity=$derived(entry.person?.name??(entry.character.performerId?'Missing performer':'Unknown'))
  const context=$derived(entry.look?entry.character.label:count+(count===1?' appearance':' appearances'))
  const meta=$derived(context+' · #'+entry.scene+' '+entry.title+' · '+identity)
</script>
<Card variant="character" title={entry.look?.label??entry.character.label}
  {image} {open} {list} {select} {selected} meta={caption??meta}>
  {#snippet art()}
    <Picture src={staged?png+staged.data:frame} fallback={{kind:'character',id:key}}/>
  {/snippet}
</Card>
