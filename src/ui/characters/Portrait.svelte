<script lang="ts">
  import type {Entry} from '../../core/characters'
  import type {Upload} from '../../adapters/stash/artwork'
  import {portraitVisual} from './portrait'
  import Picture from '../taxonomy/Picture.svelte'
  import Card from '../shared/Card.svelte'
  import {characterName} from '../../core/identity'
  let {entry,open,href,list=false,select,selected=false,caption,badge,uploads=[]}:{
    caption?:string,badge?:string,uploads?:Upload[],href?:string,
    entry:Entry,open?:()=>void,list?:boolean,select?:()=>void,selected?:boolean
  }=$props()
  const visual=$derived(portraitVisual(entry,uploads))
  const count=$derived(entry.variants.length)
  const identity=$derived(entry.person?.name??(entry.character.performerId?'Missing performer':'Unknown'))
  const name=$derived(characterName(entry.character,entry.person?[entry.person]:[]))
  const context=$derived(entry.look?name:count+(count===1?' appearance':' appearances'))
  const meta=$derived(context+' · #'+entry.scene+' '+entry.title+' · '+identity)
</script>
<Card variant="character" title={entry.look?.label??name}
  image={visual.native} {open} {href} {list} {select} {selected} {badge} meta={caption??meta}>
  {#snippet art()}
    <Picture src={visual.source} fallback={visual.fallback}/>
  {/snippet}
</Card>
