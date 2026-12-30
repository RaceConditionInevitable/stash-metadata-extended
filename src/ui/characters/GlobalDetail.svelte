<script lang="ts">
  import {onMount,tick} from 'svelte'
  import {performerRepository,profileFields,type ProfileFields as Fields} from '../../adapters/stash/performers'
  import {characterLibrary} from '../../adapters/stash/characters'
  import {sceneReader} from '../../adapters/stash/scenes'
  import {portrait} from '../../adapters/stash/sceneEdit'
  import type {Named,PerformerProfile,SceneDetail} from '../../adapters/stash/probe'
  import type {Identity} from '../../core/characters'
  import {genders,normalizeGender} from '../../core/gender'
  import {characterLink,performerLink} from '../../plugin/routes'
  import {decodeFile,normalize} from '../taxonomy/upload'
  import {png} from '../../adapters/stash/artwork'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Card from '../shared/Card.svelte'
  import Cover from '../shared/Cover.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Notice from '../shared/Notice.svelte'
  import Review from '../shared/Review.svelte'
  import Tabs from '../shared/Tabs.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Picture from '../taxonomy/Picture.svelte'
  import Choices from '../scenes/Choices.svelte'
  import Facts from '../scenes/Facts.svelte'
  import Portrait from './Portrait.svelte'
  import {targets} from '../shared/media'
  import ProfileFields from './ProfileFields.svelte'

  let {id,edit,guard}:{id:string,edit:boolean,guard:(v:boolean)=>void}=$props()
  let person=$state.raw<PerformerProfile|null>(),draft=$state<Fields>(),tags=$state<Named[]>([])
  let image=$state<string>(),proposal=$state<Fields>(),busy=$state(false),choosing=$state(false)
  let error=$state(''),extensionError=$state(''),success=$state(''),occurrenceError=$state('')
  let occurrences=$state.raw<Identity[]>(),native=$state.raw<{id:string,title:string}[]>([]),skipped=$state<string[]>([])
  let performerFacts=$state.raw<{id:string,title:string,count:number}[]>([])
  type InspectionState={
    request:number,scene:string,occurrence?:string,
    status:'loading'|'ready'|'error',row?:SceneDetail,error?:string
  }
  let inspection=$state.raw<InspectionState|null>(null)
  let inspectionRequest=0,inspectionController:AbortController|null=null,inspectionOpener:HTMLElement|null=null
  let heading:HTMLElement
  let inspectionHeading=$state<HTMLElement>()
  let reviewHeading=$state<HTMLElement>()
  let reviewButton=$state<HTMLButtonElement>()
  const controller=new AbortController()
  const {signal}=controller
  const repo=performerRepository(signal)
  const nativeOnly=$derived(native.filter(scene=>!occurrences?.some(o=>o.scene===scene.id)))
  const factsOnly=$derived(performerFacts.filter(scene=>!native.some(n=>n.id===scene.id)&&!occurrences?.some(o=>o.scene===scene.id)))
  const fromLibrary=history.state?.fromCharacterLibrary===true
  const tabItems=$derived([
    {value:'overview',label:'Overview'},
    {value:'scenes',label:'Scenes',disabled:!!proposal},
    {value:'appearances',label:'Appearances',disabled:!!proposal},
    {value:'relationships',label:'Relationships',disabled:!!proposal},
    {value:'tags',label:'Tags',disabled:!!proposal},
  ])
  let activeTab=$state('overview')
  const appearances=$derived((occurrences??[]).flatMap(entry=>entry.variants.map(look=>({entry,look}))))
  const appearanceCount=$derived(occurrences?.reduce((total,entry)=>total+entry.variants.length,0)??0)
  const associatedCount=$derived((occurrences?.length??0)+nativeOnly.length+factsOnly.length)

  function genderLabel(value?:string|null) {
    const gender=normalizeGender(value)
    return gender?genders[gender]:'Not recorded'
  }
  function clearInspection(){
    inspectionRequest+=1
    inspectionController?.abort()
    inspectionController=null
    inspection=null
    inspectionOpener=null
  }
  function changeTab(value:string){
    if(proposal&&value!=='overview')return
    if(value===activeTab)return
    activeTab=value
    if(value!=='scenes')clearInspection()
  }
  const dirty=$derived(!!(draft&&person&&(JSON.stringify({...draft,tag_ids:tags.map(t=>t.id).sort()})!==JSON.stringify(profileFields(person))||image)))
  $effect(()=>guard(dirty))
  onMount(()=>{
    heading.focus({preventScroll:true})
    void load()
    return ()=>{
      controller.abort()
      inspectionRequest+=1
      inspectionController?.abort()
      inspectionController=null
      inspectionOpener=null
      guard(false)
    }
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
  function usableOpener(opener:HTMLElement|null):opener is HTMLElement {
    return !!opener&&opener.isConnected&&!opener.closest('[inert]')&&
      !(opener instanceof HTMLButtonElement&&opener.disabled)
  }
  async function focusInspection(opener:HTMLElement|null,request:number) {
    await tick()
    if(request!==inspectionRequest||activeTab!=='scenes'||inspection?.request!==request||!inspectionHeading?.isConnected)return
    if(!opener||document.activeElement!==opener)return
    if(!usableOpener(opener))return
    inspectionHeading.focus()
  }
  async function inspect(scene:string,occurrence:string|undefined,opener:HTMLElement|null){
    if(activeTab!=='scenes')return
    inspectionController?.abort()
    const request=++inspectionRequest
    const controller=new AbortController()
    inspectionController=controller
    inspectionOpener=opener
    inspection={request,scene,occurrence,status:'loading'}
    try {
      const row=await sceneReader(controller.signal).detail(scene)
      if(request!==inspectionRequest||controller.signal.aborted||activeTab!=='scenes'||signal.aborted)return
      if(!row) throw Error('Scene no longer exists.')
      if(inspectionController===controller)inspectionController=null
      inspection={request,scene,occurrence,status:'ready',row}
      await focusInspection(inspectionOpener,request)
    } catch(e) {
      if(request!==inspectionRequest||controller.signal.aborted||activeTab!=='scenes'||signal.aborted)return
      if(inspectionController===controller)inspectionController=null
      inspection={request,scene,occurrence,status:'error',error:inspectionMessage(e)}
      await focusInspection(inspectionOpener,request)
    }
  }
  async function closeInspection(){
    const opener=inspectionOpener
    clearInspection()
    await tick()
    if(signal.aborted||activeTab!=='scenes'||inspection||!usableOpener(opener))return
    opener.focus({preventScroll:true})
    opener.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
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
    changeTab('overview')
    proposal={...snapshot,name:snapshot.name.trim(),alias_list:snapshot.alias_list.map(value=>value.trim()).filter(Boolean),
      tag_ids:tags.map(t=>t.id).sort()}
    await tick()
    reviewHeading?.focus()
  }
  async function backToEditing(){
    proposal=undefined
    error=''
    await tick()
    reviewButton?.focus()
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
  function inspectionMessage(error:unknown) {return error instanceof Error&&error.name!=='ZodError'?error.message:'Cannot read contextual assignments.'}
</script>

{#snippet tabPanel(value:string)}
  {#if person}
  {#if value==='overview'}
    <div class="smx-section">
      <section class="smx-section">
        <div class="smx-section-head"><h2 class="smx-section-title">Profile</h2></div>
        {#if draft&&!extensionError}
          <p class="smx-meta">Edits here update the native performer in Classic Stash and every scene. Scene occurrences and reviews are stored separately.</p>
          <fieldset disabled={busy}>
            {#if proposal}
              <h2 tabindex="-1" bind:this={reviewHeading} class="smx-section-title">Review global character changes</h2>
              <Notice kind="partial" message="Profile review is active. Save the changes or choose Back to editing to unlock the other tabs."/>
              <Review changes={compare}/>
              {#if image}<div class="proposed smx-media-well smx-media-well--portrait"><img src={image} alt="Proposed global portrait"/></div>{/if}
            {:else}
              <ProfileFields bind:value={draft}/>
              <label class="smx-field"><span class="smx-label">Replace global portrait</span>
                <input type="file" accept="image/*" onchange={e=>void upload(e.currentTarget.files?.[0])}/></label>
              {#if image}<div class="proposed smx-media-well smx-media-well--portrait"><img src={image} alt="Proposed global portrait"/></div><button type="button" onclick={()=>image=undefined}>Discard proposed portrait</button>{/if}
              <h3 class="smx-subheading">General character tags</h3>
              <div class="smx-actions">{#each tags as tag (tag.id)}<TagChip label={tag.name} pressed toggle={()=>tags=tags.filter(t=>t.id!==tag.id)}/>{/each}</div>
              <button type="button" onclick={()=>choosing=!choosing}>{choosing?'Close tag picker':'Choose general tags'}</button>
              {#if choosing}<Choices kind="tags" bind:selected={tags}/>{/if}
            {/if}
          </fieldset>
        {:else}
          <dl class="profile-fields">
            <div><dt class="smx-meta">Aliases</dt><dd>{person.alias_list.join(' · ')||'None'}</dd></div>
            <div><dt class="smx-meta">Gender</dt><dd>{genderLabel(person.gender)}</dd></div>
            <div><dt class="smx-meta">Description</dt><dd>{person.details||'None'}</dd></div>
          </dl>
          <h3 class="smx-subheading">General character tags</h3>
          <div class="smx-actions">{#each person.tags as tag (tag.id)}<TagChip label={tag.name}/>{:else}<span class="smx-meta">None</span>{/each}</div>
        {/if}
      </section>
      <section class="smx-section smx-section-divided">
        <div class="smx-section-head"><h2 class="smx-section-title">Library summary</h2></div>
        <dl class="profile-fields summary">
          <div><dt class="smx-meta">Native scenes</dt><dd class="smx-numeric">{person.scene_count}</dd></div>
          <div><dt class="smx-meta">Recorded occurrences</dt><dd class="smx-numeric">{occurrences?occurrences.length+(skipped.length?'+':''):occurrenceError?'Unavailable':'Loading…'}</dd></div>
          <div><dt class="smx-meta">Recorded appearances</dt><dd class="smx-numeric">{occurrences?appearanceCount+(skipped.length?'+':''):occurrenceError?'Unavailable':'Loading…'}</dd></div>
        </dl>
        {#if occurrenceError}<Notice kind="partial" message={occurrenceError}/>{/if}
        {#if skipped.length}
          <details class="smx-disclosure"><summary>Some scenes could not be included ({skipped.length})</summary>
            {#each skipped as scene}<a class="smx-action-link" href={'#scenes/'+scene}>Scene #{scene}</a> {/each}
          </details>
        {/if}
      </section>
    </div>
  {:else if value==='scenes'}
    <div class="smx-section">
      <div class="smx-section-head">
        <h2 class="smx-section-title">Scenes</h2>
        {#if occurrences}<p class="smx-meta smx-numeric">{associatedCount} associated {associatedCount===1?'scene':'scenes'}</p>{/if}
      </div>
      {#if occurrenceError}<Notice kind="partial" message={occurrenceError}/>{/if}
      {#if !occurrences}
        {#if !occurrenceError}<Notice kind="loading" message="Reading scene occurrences…"/>{/if}
      {:else if !associatedCount}
        <Notice kind="empty" message="No scene associations or occurrences."/>
      {:else}
        <MediaGrid size={targets.scene}>
          {#each occurrences as occurrence (occurrence.scene+'/'+occurrence.character.id)}
            {@const status=occurrence.person?'Identified occurrence':'Native scene link missing'}
            <div class="scene-entry">
              <Card variant="scene" title={occurrence.title} href={'#scenes/'+occurrence.scene}
                meta={`Scene #${occurrence.scene} · ${status} · ${occurrence.facts??0} confirmed ${(occurrence.facts??0)===1?'assignment':'assignments'}`}>
                {#snippet art()}<Cover kind="scene" id={occurrence.scene}/>{/snippet}
              </Card>
              <div class="smx-actions">
                <a class="smx-button-link" href={characterLink(occurrence.scene,occurrence.character.id)}>Open occurrence</a>
                <button type="button" onclick={(event)=>void inspect(occurrence.scene,occurrence.character.id,event.currentTarget)}>Inspect contextual assignments</button>
              </div>
              {#if occurrence.variants.length}
                <div class="smx-actions variants">
                  {#each occurrence.variants as look,index (look.id)}
                    <a class="smx-action-link" href={characterLink(occurrence.scene,occurrence.character.id,look.id)}>{look.label}{occurrence.variants.some(other=>other.id!==look.id&&other.label===look.label)?` · ${index+1}`:''}</a>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
          {#each nativeOnly as scene (scene.id)}
            <div class="scene-entry">
              <Card variant="scene" title={scene.title} href={'#scenes/'+scene.id}
                meta={`Scene #${scene.id} · ${skipped.includes(scene.id)?'Context unavailable':'Native association · no recorded occurrence'}`}>
                {#snippet art()}<Cover kind="scene" id={scene.id}/>{/snippet}
              </Card>
              <div class="smx-actions">
                <button type="button" onclick={(event)=>void inspect(scene.id,undefined,event.currentTarget)}>Inspect contextual assignments</button>
              </div>
            </div>
          {/each}
          {#each factsOnly as scene (scene.id)}
            <div class="scene-entry">
              <Card variant="scene" title={scene.title} href={'#scenes/'+scene.id}
                meta={`Scene #${scene.id} · ${scene.count} global-participant ${scene.count===1?'assignment':'assignments'} · no recorded occurrence`}>
                {#snippet art()}<Cover kind="scene" id={scene.id}/>{/snippet}
              </Card>
              <div class="smx-actions">
                <button type="button" onclick={(event)=>void inspect(scene.id,undefined,event.currentTarget)}>Inspect contextual assignments</button>
              </div>
            </div>
          {/each}
        </MediaGrid>
      {/if}
      {#if inspection}
        <section class="smx-section smx-section-divided" aria-label="Contextual assignments" aria-busy={inspection.status==='loading'}>
          <div class="smx-section-head">
            <h2 tabindex="-1" bind:this={inspectionHeading} class="smx-section-title">Contextual assignments · Scene #{inspection.scene}</h2>
            <button type="button" onclick={()=>void closeInspection()}>Close contextual assignments</button>
          </div>
          {#if inspection.status==='loading'}
            <Notice kind="loading" message="Reading contextual assignments…"/>
          {:else if inspection.status==='error'}
            <Notice kind="error" message={inspection.error??'Cannot read contextual assignments.'}/>
          {:else if inspection.row}
            {#key inspection.request}
              <Facts row={inspection.row} character={inspection.occurrence} performer={id}/>
            {/key}
          {/if}
        </section>
      {/if}
    </div>
  {:else if value==='appearances'}
    <div class="smx-section">
      <div class="smx-section-head">
        <h2 class="smx-section-title">Appearances</h2>
        {#if occurrences}<p class="smx-meta smx-numeric">{appearanceCount} recorded {appearanceCount===1?'appearance':'appearances'}</p>{/if}
      </div>
      {#if occurrenceError}<Notice kind="partial" message={occurrenceError}/>{/if}
      {#if !occurrences}
        {#if !occurrenceError}<Notice kind="loading" message="Reading scene occurrences…"/>{/if}
      {:else if !appearances.length}
        <Notice kind="empty" message="No recorded appearances."/>
      {:else}
        <MediaGrid size={targets.character}>
          {#each appearances as {entry,look} (entry.scene+'/'+entry.character.id+'/'+look.id)}
            {@const item={...entry,look}}
            <div class="appearance-entry">
              <Portrait entry={item} caption={`Scene #${entry.scene} · ${entry.title}`}
                href={characterLink(entry.scene,entry.character.id,look.id)}/>
            </div>
          {/each}
        </MediaGrid>
      {/if}
    </div>
  {:else if value==='relationships'}
    <div class="smx-section">
      <div class="smx-section-head"><h2 class="smx-section-title">Relationships</h2></div>
      <p class="smx-meta">Cross-scene relationship evidence from this character's perspective is not available yet. Confirmed assignments remain on each scene occurrence.</p>
      <Notice kind="empty" message="Cross-scene relationship browsing is not implemented in this milestone."/>
    </div>
  {:else if value==='tags'}
    <div class="smx-section">
      <div class="smx-section-head"><h2 class="smx-section-title">Tags</h2></div>
      <Notice kind="empty" message="Consolidated tag browsing is not implemented in this milestone. General performer tags and contextual tags remain distinct below."/>
      <section class="smx-section smx-section-divided">
        <div class="smx-section-head"><h3 class="smx-subheading">General performer tags</h3></div>
        <p class="smx-meta">Native performer metadata managed from Overview and Edit global character.</p>
        <div class="smx-actions">{#each person.tags as tag (tag.id)}<TagChip label={tag.name}/>{:else}<span class="smx-meta">None</span>{/each}</div>
      </section>
      <section class="smx-section smx-section-divided">
        <div class="smx-section-head"><h3 class="smx-subheading">Contextual tags</h3></div>
        <p class="smx-meta">Confirmed scene and appearance assignments remain scene-local and are not merged into native performer tags.</p>
        <Notice kind="empty" message="Cross-scene contextual tag browsing is not implemented in this milestone."/>
      </section>
    </div>
  {/if}
  {/if}
{/snippet}

<section class="smx-page">
  <Breadcrumbs ancestors={[{label:'Characters',href:'#characters',back:fromLibrary}]} current={person?.name??'Global character'}/>
  <header class="detail-header" class:no-art={!person}>
    {#if person}
      <div class="detail-art smx-media-well smx-media-well--portrait">
        <Picture src={portrait(person)} fallback={{kind:'character',id:'performer/'+person.id}} alt={'Portrait for '+person.name}/>
      </div>
    {/if}
    <div class="smx-title-block identity">
      <h1 tabindex="-1" bind:this={heading} class="smx-page-title">{person?.name??'Global character'}</h1>
      {#if person}<p class="smx-meta">Global character · Native performer #{person.id}</p>{/if}
    </div>
    {#if person && !extensionError}
      <div class="smx-actions actions">
        {#if draft}
          {#if proposal}
            <button type="button" disabled={busy} onclick={()=>void backToEditing()}>Back to editing</button>
            <button type="button" data-primary disabled={busy||!compare.length} onclick={save}>Save global character</button>
          {:else}
            <button type="button" disabled={busy} onclick={()=>{start(person!);choosing=false;error=''}}>Discard global edits</button>
            <a class="smx-button-link" href={performerLink(id)}>Global profile</a>
            <button type="button" data-primary bind:this={reviewButton} disabled={busy||!dirty} onclick={review}>Review global changes</button>
          {/if}
        {:else}
          <a class="smx-button-link" href={performerLink(id,true)}>Edit global character</a>
        {/if}
      </div>
    {/if}
  </header>
  {#if error}<Notice kind="error" message={error} retry={!person?load:undefined}/>{/if}
  {#if success}<Notice kind="success" message={success}/>{/if}
  {#if extensionError}<Notice kind="error" message={extensionError}/>{/if}
  {#if person===null}<Notice kind="missing" message="This native performer no longer exists."/>
  {:else if !person&&!error}<Notice kind="loading" message="Reading the native profile…"/>
  {:else if person}
    <div class="detail-tabs">
      <Tabs label="Global character sections" items={tabItems} value={activeTab} onChange={changeTab} panel={tabPanel}/>
    </div>
  {/if}
</section>
<style>
  .detail-header{display:grid;grid-template-columns:160px minmax(0,1fr) auto;gap:var(--space-4);align-items:start;min-width:0}
  .detail-header.no-art{grid-template-columns:minmax(0,1fr)}
  .detail-art{width:160px;max-width:100%}
  .identity{display:grid;gap:var(--space-1);min-width:0}
  .identity p{margin:0}
  .actions{justify-content:flex-end}
  .detail-tabs{min-width:0}
  .detail-tabs :global(.tab-panel){padding-top:var(--space-3)}
  .detail-tabs :global(p.smx-meta){margin:0}
  .profile-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:var(--space-2) var(--space-4);margin:0}
  .profile-fields div{min-width:0}
  .profile-fields dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
  fieldset{display:grid;gap:var(--space-2);border:0;padding:0;min-width:0;max-width:640px}
  .proposed{width:180px;max-width:100%}
  .scene-entry,.appearance-entry{display:grid;gap:var(--space-2);min-width:0}
  .scene-entry button{scroll-margin-block-start:calc(var(--bar) + var(--space-2))}
  .variants{align-items:baseline}
  @media(max-width:700px){
    .detail-header{grid-template-columns:110px minmax(0,1fr);gap:var(--space-3)}
    .detail-art{width:110px}
    .actions{grid-column:1/-1;justify-content:flex-start}
  }
</style>
