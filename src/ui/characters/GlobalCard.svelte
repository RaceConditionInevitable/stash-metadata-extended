<script lang="ts">
  import type {PerformerProfile} from '../../adapters/stash/probe'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import Card from '../shared/Card.svelte'
  import Cover from '../shared/Cover.svelte'
  let {person,meta='',list=false,open,select,selected=false}:{
    person:PerformerProfile,meta?:string,list?:boolean,open?:()=>void,select?:()=>void,selected?:boolean
  }=$props()
</script>
<Card variant="character" title={person.name} {meta} image={portrait(person)} {list} {open} {select} {selected}>
  {#snippet art()}<Cover kind="character" id={'performer/'+person.id}/>{/snippet}
</Card>
