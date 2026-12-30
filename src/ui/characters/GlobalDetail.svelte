<script lang="ts">
  import {onMount,tick} from 'svelte'
  import {performerRepository,profileFields,type ProfileFields as Fields} from '../../adapters/stash/performers'
  import {characterLibrary} from '../../adapters/stash/characters'
  import {sceneReader} from '../../adapters/stash/scenes'
  import type {Named,PerformerProfile,SceneDetail} from '../../adapters/stash/probe'
  import type {Identity} from '../../core/characters'
  import {genders,normalizeGender} from '../../core/gender'
  import {characterLink,performerLink} from '../../plugin/routes'
  import {decodeFile,normalize} from '../taxonomy/upload'
  import {png} from '../../adapters/stash/artwork'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Notice from '../shared/Notice.svelte'
  import Review from '../shared/Review.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Choices from '../scenes/Choices.svelte'
  import Facts from '../scenes/Facts.svelte'
  import GlobalCard from './GlobalCard.svelte'
  import ProfileFields from './ProfileFields.svelte'

  let {id,edit,guard}:{id:string,edit:boolean,guard:(v:boolean)=>void}=$props()
  let person=$state.raw<PerformerProfile|null>(),draft=$state<Fields>(),tags=$state<Named[]>([])
  let image=$state<string>(),proposal=$state<Fields>(),busy=$state(false),choosing=$state(false)
  let error=$state(''),extensionError=$state(''),success=$state(''),occurrenceError=$state('')
  let occurrences=$state.raw<Identity[]>(),native=$state.raw<{id:string,title:string}[]>([]),skipped=$state<string[]>([])
  let performerFacts=$state.raw<{id:string,title:string,count:number}[]>([])
  let inspection=$state.raw<{row:SceneDetail,occurrence?:string}>()
  let heading:HTMLElement
  let reviewHeading=$state<HTMLElement>()
  const controller=new AbortController()
  const {signal}=controller
  const repo=performerRepository(signal)
  const nativeOnly=$derived(native.filter(scene=>!occurrences?.some(o=>o.scene===scene.id)))
  const factsOnly=$derived(performerFacts.filter(scene=>!native.some(n=>n.id===scene.id)&&!occurrences?.some(o=>o.scene===scene.id)))
  const fromLibrary=history.state?.fromCharacterLibrary===true
  function genderLabel(value?:string|null) {
    const gender=normalizeGender(value)
    return gender?genders[gender]:'Not recorded'
  }
  const dirty=$derived(!!(draft&&person&&(JSON.stringify({...draft,tag_ids:tags.map(t=>t.id).sort()})!==JSON.stringify(profileFields(person))||image)))
  $effect(()=>guard(dirty))
  onMount(()=>{
    heading.focus({preventScroll:true})
    void load()
    return ()=>{controller.abort();guard(false)}
  })
  async function load() {
    error=''
    try {
      person=await repo.get(id)
      if(signal.aborted||!person)return
      await readExtension(person)
      if(edit) start(person)
      void loadOccurrences()
    } catch(e) {if(!signal.aborted) error=message(e)}
  }
  async function readExtension(person:PerformerProfile) {
    extensionError=''
    try {await repo.extension(person)}
    catch {extensionError='This character has an invalid or unsupported SMX performer extension. Global editing is disabled.'}
  }
  function start(value:PerformerProfile) {
    draft=profileFields(value)
    tags=structuredClone(value.tags)
    image=undefined
    proposal=undefined
  }
  async function loadOccurrences(){
    try {
      const library=await characterLibrary(signal)
      const data=await library.scan(()=>{})
      if(signal.aborted)return
      occurrences=data.rows.filter(row=>row.character.performerId===id)
      native=data.nativeScenes.get(id)??[]
      performerFacts=data.performerFacts.get(id)??[]
      skipped=data.skipped
    } catch(e) {if(!signal.aborted) occurrenceError=message(e)}
  }
  async function inspect(scene:string,occurrence?:string){
    inspection=undefined
    occurrenceError=''
    try {
      const row=await sceneReader(signal).detail(scene)
      if(!row) throw Error('Scene no longer exists.')
      if(!signal.aborted) inspection={row,occurrence}
    } catch(e) {if(!signal.aborted) occurrenceError=message(e)}
  }
  async function upload(file?:File) {
    if(!file)return
    busy=true;error=''
    try {image=png+(await normalize(await decodeFile(file))).data}
    catch(e) {error=message(e)}
    finally {busy=false}
  }
  async function review(){
    if(!draft||!person)return
    const snapshot=$state.snapshot(draft)
    if(!snapshot.name.trim()){error='Enter a global name.';return}
    error=''
    proposal={...snapshot,name:snapshot.name.trim(),alias_list:snapshot.alias_list.map(value=>value.trim()).filter(Boolean),
      tag_ids:tags.map(t=>t.id).sort()}
    await tick()
    reviewHeading?.focus()
  }
  const compare=$derived.by(()=>{
    if(!person||!proposal)return []
    const before=profileFields(person)
    const changes=[
      {label:'Name',before:before.name,after:proposal.name},
      {label:'Aliases',before:before.alias_list.join(' · '),after:proposal.alias_list.join(' · ')},
      {label:'Gender',before:genderLabel(before.gender),after:genderLabel(proposal.gender)},
      {label:'Description',before:before.details,after:proposal.details},
      {label:'General character tags',before:person.tags.map(t=>t.name+' #'+t.id).sort().join(' · '),after:tags.map(t=>t.name+' #'+t.id).sort().join(' · ')}
    ].filter(row=>row.before!==row.after)
    if(image)changes.push({label:'Portrait',before:'Current image',after:'New image'})
    return changes
  })
  async function save(){
    if(!person||!proposal||!compare.length)return
    busy=true;error=''
    try {
      person=await repo.save(person,$state.snapshot(proposal),{image})
      start(person);choosing=false
      success='Global character saved and verified.'
    } catch(e) {error=message(e)}
    finally {busy=false}
  }
  function message(error:unknown) {return error instanceof Error&&error.name!=='ZodError'?error.message:'Cannot verify global character data.'}
</script>
<section class="smx-page">
  <header class="smx-page-head">
    <div class="title-block">
      <Breadcrumbs ancestors={[{label:'Characters',href:'#characters',back:fromLibrary}]} current={person?.name??'Global character'}/>
      <h1 tabindex="-1" bind:this={heading} class="smx-page-title">{person?.name??'Global character'}</h1>
    </div>
    {#if person}
      {#if draft&&!extensionError}
        {#if proposal}
          <div class="smx-actions">
            <button type="button" disabled={busy} onclick={()=>proposal=undefined}>Back to editing</button>
            <button type="button" data-primary disabled={busy||!compare.length} onclick={save}>Save global character</button>
          </div>
        {:else}
          <div class="smx-actions">
            <button type="button" disabled={busy} onclick={()=>{start(person!);choosing=false;error=''}}>Discard global edits</button>
            <a class="smx-button-link" href={performerLink(id)}>Global profile</a>
            <button type="button" data-primary disabled={busy||!dirty} onclick={review}>Review global changes</button>
          </div>
        {/if}
      {:else if !extensionError}
        <div class="smx-actions"><a class="smx-button-link" href={performerLink(id,true)}>Edit global character</a></div>
      {/if}
    {/if}
  </header>
  {#if error}<Notice kind="error" message={error} retry={!person?load:undefined}/>{/if}
  {#if success}<Notice kind="success" message={success}/>{/if}
  {#if extensionError}<Notice kind="error" message={extensionError}/>{/if}
  {#if person===null}<Notice kind="missing" message="This native performer no longer exists."/>
  {:else if !person&&!error}<Notice kind="loading" message="Reading the native profile…"/>
  {:else if person}
    <div class="detail">
      <GlobalCard {person}/>
      <div class="detail-copy">
        <p class="smx-meta">Global character · Native performer #{person.id}</p>
        {#if draft&&!extensionError}
          <p class="smx-meta">Edits here update the native performer in Classic Stash and every scene. Scene occurrences and reviews are stored separately.</p>
          <fieldset disabled={busy}>
            {#if proposal}
              <h2 tabindex="-1" bind:this={reviewHeading}>Review global character changes</h2>
              <Review changes={compare}/>
              {#if image}<img src={image} alt="Proposed global portrait"/>{/if}
            {:else}
              <ProfileFields bind:value={draft}/>
              <label class="smx-field"><span class="smx-label">Replace global portrait</span>
                <input type="file" accept="image/*" onchange={e=>void upload(e.currentTarget.files?.[0])}/></label>
              {#if image}<button type="button" onclick={()=>image=undefined}>Discard proposed portrait</button>{/if}
              <h3 class="smx-subheading">General character tags</h3>
              <div class="smx-actions">{#each tags as tag (tag.id)}<TagChip label={tag.name} pressed toggle={()=>tags=tags.filter(t=>t.id!==tag.id)}/>{/each}</div>
              <button type="button" onclick={()=>choosing=!choosing}>{choosing?'Close tag picker':'Choose general tags'}</button>
              {#if choosing}<Choices kind="tags" bind:selected={tags}/>{/if}
            {/if}
          </fieldset>
        {:else}
          <dl><dt>Aliases</dt><dd>{person.alias_list.join(' · ')||'None'}</dd>
            <dt>Gender</dt><dd>{genderLabel(person.gender)}</dd>
            <dt>Description</dt><dd>{person.details||'None'}</dd></dl>
          <h3 class="smx-subheading">General character tags</h3>
          <div class="smx-actions">{#each person.tags as tag (tag.id)}<TagChip label={tag.name}/>{:else}<span class="smx-meta">None</span>{/each}</div>
        {/if}
      </div>
    </div>
    <h2>Scenes and appearances</h2>
    <p class="smx-meta">{person.scene_count} native scenes
      {#if occurrences} · {occurrences.length}{skipped.length?'+':''} recorded occurrences · {occurrences.reduce((total,o)=>total+o.variants.length,0)}{skipped.length?'+':''} recorded appearances{/if}
    </p>
    {#if occurrenceError}<Notice kind="partial" message={occurrenceError}/>{/if}
    {#if skipped.length}
      <details class="smx-disclosure"><summary>Some scenes could not be included ({skipped.length})</summary>
        {#each skipped as scene}<a class="smx-action-link" href={'#scenes/'+scene}>Scene #{scene}</a> {/each}
      </details>
    {/if}
    {#if !occurrences&&!occurrenceError}<Notice kind="loading" message="Reading scene occurrences…"/>{/if}
    {#each occurrences??[] as occurrence (occurrence.scene+'/'+occurrence.character.id)}
      <article class="occurrence">
        <h3><a class="smx-action-link" href={characterLink(occurrence.scene,occurrence.character.id)}>{occurrence.title} · Open occurrence</a></h3>
        <p class="smx-meta">{occurrence.person?'Identified occurrence':'Native scene link missing'} · {occurrence.facts} confirmed assignments</p>
        <div class="smx-actions">{#each occurrence.variants as look,index (look.id)}
          <a class="smx-action-link" href={characterLink(occurrence.scene,occurrence.character.id,look.id)}>{look.label}{occurrence.variants.some(other=>other.id!==look.id&&other.label===look.label)?` · ${index+1}`:''}</a>
        {/each}</div>
        <button type="button" onclick={()=>inspect(occurrence.scene,occurrence.character.id)}>Inspect contextual assignments</button>
      </article>
    {/each}
    {#each nativeOnly as scene (scene.id)}
      <article class="occurrence"><a class="smx-action-link" href={'#scenes/'+scene.id}>{scene.title}</a> · <span class="smx-meta">{skipped.includes(scene.id)?'Context unavailable':'Native association · no recorded occurrence'}</span>
        <button type="button" onclick={()=>inspect(scene.id)}>Inspect contextual assignments</button>
      </article>
    {/each}
    {#each factsOnly as scene (scene.id)}
      <article class="occurrence"><a class="smx-action-link" href={'#scenes/'+scene.id}>{scene.title}</a> · <span class="smx-meta">{scene.count} global-participant assignments · no recorded occurrence</span>
        <button type="button" onclick={()=>inspect(scene.id)}>Inspect contextual assignments</button>
      </article>
    {/each}
    {#if occurrences&&!occurrences.length&&!nativeOnly.length&&!factsOnly.length}<p class="smx-meta">No scene associations or occurrences.</p>{/if}
    {#if inspection}
      {#key inspection.row.id}
        <section class="occurrence smx-section" aria-label="Contextual assignments">
          <h2>Contextual assignments · Scene #{inspection.row.id}</h2>
          <Facts row={inspection.row} character={inspection.occurrence} performer={id}/>
          <button type="button" onclick={()=>inspection=undefined}>Close contextual assignments</button>
        </section>
      {/key}
    {/if}
  {/if}
</section>
<style>
  .title-block{display:grid;gap:var(--space-1)}
  .detail{display:grid;grid-template-columns:minmax(125px,220px) minmax(0,1fr);gap:20px}
  .detail-copy{display:grid;gap:var(--space-2);min-width:0}
  .detail-copy :global(.smx-actions){margin:6px 0}
  .occurrence{display:grid;gap:var(--space-1);border-top:var(--border-width) solid var(--line);padding:10px 0}
  .occurrence h3{margin:0}
  .occurrence p{margin:0}
  .occurrence > button{justify-self:start}
  .occurrence :global(.smx-actions){margin:0}
  fieldset{display:grid;gap:var(--space-2);border:0;padding:0;min-width:0;max-width:640px}
  img{max-width:180px}
  dt{color:var(--sub)}
  dd{margin:0 0 var(--space-2);white-space:pre-wrap}
  h2{margin-top:var(--space-4)}
  @media(max-width:550px){.detail{grid-template-columns:1fr}.detail>:global(article){max-width:175px}}
</style>
