<script lang="ts">
  import {onDestroy,tick} from 'svelte'
  import {performerRepository,type ProfileFields as Fields} from '../../adapters/stash/performers'
  import type {Named} from '../../adapters/stash/probe'
  import type {Character} from '../../core/model'
  import {genders,normalizeGender} from '../../core/gender'
  import ProfileFields from './ProfileFields.svelte'
  import Review from '../shared/Review.svelte'
  import Notice from '../shared/Notice.svelte'

  let {scene,file,occurrence,pick,cancel,working}:{scene:string,file:string,occurrence:Character,
    pick:(person:Named)=>void,cancel:()=>void,working:(busy:boolean)=>void}=$props()
  const placeholder=(name:string)=>/^(?:unknown|unidentified)(?:\s+#?\d+)?$/i.test(name)
  let fields=$state<Fields>({name:'',gender:null,alias_list:[],details:'',tag_ids:[]})
  const key=$derived('smx.performer-creation.'+location.pathname+'/'+scene+'/'+file+'/'+occurrence.id)
  let token=$state(''),proposal=$state<Fields>(),error=$state(''),busy=$state(false)
  let heading=$state<HTMLElement>()
  const controller=new AbortController()
  onDestroy(()=>controller.abort())
  $effect(()=>{
    const source=occurrence
    fields={name:placeholder(source.label)?'':source.label,gender:normalizeGender(source.gender)??null,
      alias_list:[],details:'',tag_ids:[]}
    try {token=sessionStorage.getItem(key)??''}
    catch {error='Tab recovery is unavailable. Use Classic Stash to create and then select the performer.'}
  })
  async function review(){
    const current=$state.snapshot(fields)
    if(!current.name.trim()||placeholder(current.name.trim())) {
      error='Enter the character’s name before creating a global record.'
      return
    }
    proposal={...current,name:current.name.trim(),alias_list:current.alias_list.map(value=>value.trim()).filter(Boolean)}
    error=''
    await tick()
    heading?.focus()
  }
  async function run(checkOnly:boolean) {
    if(busy)return
    busy=true;working(true);error=''
    try {
      const repo=performerRepository(controller.signal)
      if(checkOnly) {
        const found=await repo.recoverCreation(token)
        if(found){pick(found);return}
        error='No performer with this receipt was found yet. Check again or choose an existing performer. SMX will not repeat an uncertain creation.'
        return
      }
      if(!proposal||token)return
      await repo.checkNewName(proposal.name)
      const operation=crypto.randomUUID()
      sessionStorage.setItem(key,operation)
      token=operation
      pick(await repo.create($state.snapshot(proposal),operation))
    } catch(e) {error=e instanceof Error?e.message:'Cannot verify performer creation.'}
    finally {busy=false;working(false)}
  }
</script>
<section aria-label="Create global character">
  <h3>Create global character</h3>
  <p>This creates a native Stash performer first. The occurrence will be linked only after the scene changes are reviewed and saved.</p>
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if token}
    <button disabled={busy} onclick={()=>run(true)}>Check pending creation</button>
  {:else if proposal}
    <h4 tabindex="-1" bind:this={heading}>Review new global character</h4>
    <Review changes={[
      {label:'Name',before:'New performer',after:proposal.name},
      {label:'Gender',before:'Not recorded',after:proposal.gender?genders[proposal.gender]:'Not recorded'},
      {label:'Aliases',before:'None',after:proposal.alias_list.join(' · ')||'None'},
      {label:'Description',before:'None',after:proposal.details||'None'}
    ]}/>
    <button disabled={busy} onclick={()=>proposal=undefined}>Back to global fields</button>
    <button data-primary disabled={busy} onclick={()=>run(false)}>Create and verify performer</button>
  {:else}
    <ProfileFields bind:value={fields}/>
    {#if occurrence.notes}<button onclick={()=>fields.details=occurrence.notes??''}>Use scene notes as proposed description</button>{/if}
    <button data-primary onclick={review}>Review new performer</button>
  {/if}
  <button disabled={busy} onclick={cancel}>Back to performer picker</button>
</section>
<style>section{display:grid;gap:8px}p{color:var(--sub)}</style>
