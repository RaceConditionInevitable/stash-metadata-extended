<script lang="ts">
  import {onDestroy,tick} from 'svelte'
  import {beginEdit,type SceneReview} from '../../adapters/stash/sceneEdit'
  import type {SceneDetail,Named} from '../../adapters/stash/probe'
  import {linkPerformer} from '../../core/model'
  import {paths} from '../taxonomy/catalog'
  import Choices from '../scenes/Choices.svelte'
  import Review from '../shared/Review.svelte'
  import Notice from '../shared/Notice.svelte'

  let {row,id,guard,saved}:{row:SceneDetail,id:string,guard:(v:boolean)=>void,saved:()=>void}=$props()
  let choosing=$state(false),busy=$state(false),error=$state('')
  let selected=$state<Named>(),proposal=$state<SceneReview>()
  let box:HTMLFieldSetElement
  const controller=new AbortController()
  onDestroy(()=>controller.abort())
  async function focus(){
    await tick()
    box?.querySelector<HTMLElement>('input,button')?.focus()
  }
  async function review(){
    if(!selected) return
    const person=selected
    busy=true
    error=''
    try {
      const session=await beginEdit(row,paths,controller.signal)
      const index=session.draft.characters.findIndex(c=>c.id===id)
      const character=session.draft.characters[index]
      if(character?.identityStatus!=='unknown') throw Error('Character changed. Reload the scene.')
      session.draft.characters[index]=linkPerformer(character,person.id,person)
      proposal=await session.review(session.draft,session.metadata,[])
    } catch(e) {error=e instanceof Error && e.name!=='ZodError'?e.message:'Cannot review identification.'}
    finally {busy=false;void focus()}
  }
  async function save(){
    if(!proposal) return
    busy=true
    error=''
    try {
      await proposal.save()
      if(!controller.signal.aborted) {guard(false);saved()}
    } catch(e) {
      error=e instanceof Error && e.name!=='ZodError'?e.message:'Cannot verify identification. Reload before retrying.'
      proposal=undefined
    } finally {busy=false}
  }
</script>
<fieldset disabled={busy} bind:this={box}>
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if busy}<Notice kind="loading" message="Checking scene…"/>{/if}
  {#if !choosing}
    <button data-primary onclick={()=>{choosing=true;void focus()}}>Identify</button>
  {:else}
    {#if !selected}
      <Choices kind="performers" pick={person=>{selected=person;guard(true);void focus()}}/>
    {:else}
      <p>Link performer · {selected.name} (#{selected.id})</p>
      {#if proposal}
        <Review changes={proposal.changes}/>
        <p>Keep this scene open in only one editing tab. Stash cannot lock out concurrent edits.</p>
        <button data-primary onclick={save}>Save changes</button>
      {:else}
        <button data-primary onclick={review}>Review changes</button>
      {/if}
      <button onclick={()=>{proposal=undefined;selected=undefined;error='';guard(false);void focus()}}>Choose another</button>
    {/if}
    <button onclick={()=>{choosing=false;proposal=undefined;selected=undefined;error='';guard(false);void focus()}}>Cancel</button>
  {/if}
</fieldset>
<style>
  fieldset {border:0;min-width:0;margin:12px 0;padding:0}
  button {margin:0 4px 4px 0}
</style>
