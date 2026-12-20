<script lang="ts">
  import {onDestroy,tick} from 'svelte'
  import type {SceneDetail,Named} from '../../adapters/stash/probe'
  import {safeSceneUrl,type TagEdits,beginEdit,sceneDocument,portrait,type EditSession,type SceneReview} from '../../adapters/stash/sceneEdit'
  import {sceneReader} from '../../adapters/stash/scenes'
  import type {Upload} from '../../adapters/stash/artwork'
  import {metadataSchema} from '../../core/sceneEdit'
  import {paths} from '../taxonomy/catalog'
  import Notice from '../shared/Notice.svelte'
  import Field from '../shared/Field.svelte'
  import Review from '../shared/Review.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Metadata from './Metadata.svelte'
  import Cover from '../shared/Cover.svelte'
  import Card from '../shared/Card.svelte'
  import SceneTags from './SceneTags.svelte'
  import Facts from './Facts.svelte'
  import Characters from './Characters.svelte'

  let {focusId,row,video,primary,update,guard,player}:{focusId?:string,player:import("svelte").Snippet<[number|undefined]>,row:SceneDetail,video?:HTMLVideoElement,primary:boolean,
    update:(next:SceneDetail)=>void,guard:(value:boolean)=>void}=$props()
  let session=$state<EditSession>(),proposal=$state<SceneReview>()
  let uploads=$state<Upload[]>([]),people=$state<Named[]>([])
  let tagEdits=$state<TagEdits>({add:[],remove:[]})
  let urlList=$state<HTMLDivElement>()
  async function addUrl(){
    session?.metadata.urls.push('')
    await tick()
    const inputs=urlList?.querySelectorAll('input')
    inputs?.[inputs.length-1]?.focus()
  }
  let characters=$state<Characters>()
  let restore=$state<string[]>([]),deleted=$state<string[]>([])
  let chosen=$state<'Overview'|'Characters'|'Relationships'>()
  let busy=$state(false),error=$state(''),success=$state(false)
  let cancel:Confirm,reviewHeading=$state<HTMLHeadingElement>()
  const controller=new AbortController()
  onDestroy(()=>controller.abort())
  const stored=$derived.by(()=>{
    try {return sceneDocument(row)} catch {return undefined}
  })
  const panel=$derived(chosen??(focusId?'Relationships':stored?.characters.length?'Characters':'Overview'))
  const document=$derived(session?.draft??stored)
  const missing=$derived(stored?.characters.filter(c=>c.performerId &&
    !row.performers.some(p=>p.id===c.performerId) && !restore.includes(c.performerId) &&
    document?.characters.some(d=>d.id===c.id && d.performerId===c.performerId))??[])
  const statusSummary=$derived(['answered','reviewed-unknown','not-applicable','unreviewed'].map(status=>{
    const n=document?.reviewStates.filter(r=>r.status===status).length??0
    return n?n+' '+status.replaceAll('-',' '):''
  }).filter(Boolean).join(' · '))
  const counts=$derived(document?.characters.length??0)
  function reset(){
    selectedFact=undefined
    session=undefined
    proposal=undefined
    error=''
    tagEdits={add:[],remove:[]}
    uploads=[]
    people=[]
    restore=[]
    deleted=[]
    guard(false)
  }
  async function run(action:()=>Promise<void>){
    busy=true
    error=''
    success=false
    try {await action()}
    catch(e) {
      error=e instanceof Error && e.name!=='ZodError'?e.message:'Invalid data. Check your fields and the scene version.'
    } finally {busy=false}
  }
  async function startEdit(){
    if(session) return
    const next=await beginEdit(row,paths,controller.signal)
    if(controller.signal.aborted) return
    people=$state.snapshot(row.performers)
    session=next
    guard(true)
  }
  function characterAction(action:(view:Characters)=>void){
    return run(async()=>{
      await startEdit()
      chosen='Characters'
      await tick()
      if(characters) action(characters)
    })
  }
  function relink(id:string){
    return run(async()=>{
      const person=await sceneReader(controller.signal).performer(id)
      if(!person) {
        deleted.push(id)
        return
      }
      await startEdit()
      if(!people.some(p=>p.id===id)) people.push(person)
      restore.push(id)
    })
  }
  let release=$state<string[]>([])
  let selectedFact=$state<string>()
  function review(remove:string[]=[]){
    return run(async()=>{
      if(!session) return
      const valid=metadataSchema.safeParse(session.metadata)
      if(!valid.success) throw Error('Check the date and enter a whole rating from 1 to 100, or leave it blank.')
      proposal=await session.review($state.snapshot(session.draft),valid.data,$state.snapshot(uploads),$state.snapshot(restore),$state.snapshot(tagEdits),remove)
      release=remove
      await tick()
      reviewHeading?.focus()
    })
  }
  function save(){
    return run(async()=>{
      const reviewed=proposal
      proposal=undefined
      if(!reviewed) return
      await reviewed.save()
      const current=await sceneReader(controller.signal).detail(row.id).catch(()=>null)
      if(!current) throw Error('Scene saved but no longer available. Reload before editing.')
      reset()
      update(current)
      success=true
    })
  }
</script>

{#if !session}
  <button class="edit" data-primary disabled={busy || !primary || stored===undefined} onclick={()=>run(startEdit)}>Edit scene</button>
{/if}
{@render player(stored===undefined?undefined:counts)}
<div class="editor">
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if success}<Notice kind="success" message="Scene saved and verified."/>{/if}
  {#if busy}<Notice kind="loading" message="Working…"/>{/if}
  <fieldset disabled={busy}>
    {#if proposal}
      <h2 tabindex="-1" bind:this={reviewHeading}>Review scene changes</h2>
      <Review changes={proposal.changes}/>
      {#each [...proposal.tags.add,...proposal.tags.remove,...proposal.tags.retain] as id}
        {@const owners=proposal.ownership.filter(o=>o.kind==='tag' && o.nativeId===id)}
        {@const key=session?.mappings.find(m=>m.tagId===id)?.key}
        <p>{proposal.tags.add.includes(id)?'Add':proposal.tags.remove.includes(id)?'Remove':'Keep'} · {row.tags.find(t=>t.id===id)?.name??session?.context.definitions.definitions.find(d=>d.key===key)?.displayName??tagEdits.add.find(t=>t.id===id)?.name} #{id}
          · {owners.map(o=>o.source+(o.localId?' '+o.localId.slice(0,8):'')).join(', ')||'No owners'}</p>
        {#if proposal.optional.includes(id)}
          <button onclick={()=>review(release.includes(id)?release.filter(v=>v!==id):[...release,id])}>
            {release.includes(id)?'Keep as external':'Remove last native link'} #{id}
          </button>
        {/if}
      {/each}
      <p>Performers retained · {proposal.performers.retain.map(id=>row.performers.find(p=>p.id===id)?.name??id).join(', ')||'None'}</p>
      {#each proposal.performers.add as id}
        <p>Link performer · {people.find(p=>p.id===id)?.name} (#{id})</p>
      {/each}
      {#if proposal.initialize}<p>Initialize the SMX instance registry for this library.</p>{/if}
      {#if proposal.frames}<p>Store {proposal.frames} new frame references. The scene thumbnail stays unchanged.</p>{/if}
      <p>Keep this scene open in only one editing tab. Stash cannot lock out concurrent edits.</p>
      <div class="actions">
        <button onclick={()=>proposal=undefined}>Back to editing</button>
        <button data-primary onclick={save}>Save changes</button>
      </div>
    {:else}
      <div class="tabs">
        <button aria-pressed={panel==='Characters'} onclick={()=>chosen='Characters'}>Characters ({counts})</button>
        <button aria-pressed={panel==='Relationships'} onclick={()=>chosen='Relationships'}>Relationships</button>
        <button disabled>Soundtrack</button>
        <button aria-pressed={panel==='Overview'} onclick={()=>chosen='Overview'}>Overview</button>
      </div>
      {#if stored===undefined}
        <Notice kind="error" message="Unsupported scene document or file mismatch. Editing is disabled."/>
      {/if}
      {#each missing as character (character.id)}
        {@const id=character.performerId!}
        <section class="repair" aria-label={'Repair '+character.label}>
          <Notice kind="missing" message={deleted.includes(id)?
            'Performer #'+id+' for '+character.label+' no longer exists. Choose another performer or remove the character.':
            'Missing performer link for '+character.label+' (#'+id+').'}/>
          <div class="actions">
            {#if !deleted.includes(id)}
              <button disabled={!primary} onclick={()=>relink(id)}>Re-link performer</button>
            {/if}
            <button disabled={!primary} onclick={()=>characterAction(view=>view.identify(character.id))}>Choose replacement</button>
            <button disabled={!primary} onclick={()=>characterAction(view=>view.ask('character',character.id))}>Remove character</button>
          </div>
        </section>
      {/each}
      {#each restore as id}
        {#if document?.characters.some(c=>c.performerId===id)}
          <p>Re-link staged · {people.find(p=>p.id===id)?.name} (#{id})</p>
        {/if}
      {/each}
      {#if session}
        <div class="actions">
          <button onclick={()=>cancel.show()}>Cancel edits</button>
          <button data-primary onclick={()=>review()}>Review changes</button>
          <small>Unsaved draft</small>
        </div>
      {/if}
      {#if panel==='Relationships'}
        {#key panel+(session?'edit':'view')}
          <Facts {row} {session} focusId={selectedFact??focusId}
            open={primary? id=>run(async()=>{
              await startEdit()
              selectedFact=id
              chosen='Relationships'
            }):undefined}/>
        {/key}
      {:else if panel==='Overview'}
        {#if session}
          <Field label="Title" bind:value={session.metadata.title}/>
          <SceneTags tags={row.tags} doc={session.draft} bind:edits={tagEdits} load={session.tagOptions}/>
          <div bind:this={urlList}>
            <div class="actions"><strong>URLs</strong><button onclick={addUrl}>Add URL</button></div>
            {#each session.metadata.urls as url,i}
              <div class="url">
                <input aria-label={'URL '+(i+1)} type="url" placeholder="https://…" bind:value={session.metadata.urls[i]}/>
                <button aria-label={'Remove URL '+(i+1)} onclick={()=>session?.metadata.urls.splice(i,1)}>Remove</button>
              </div>
            {/each}
          </div>
          <div class="pair">
            <label>Date<input type="date" value={session.metadata.date??''}
              oninput={e=>session!.metadata.date=e.currentTarget.value||null}/></label>
            <label>Rating (1–100)<input type="number" min="1" max="100" value={session.metadata.rating100??''}
              oninput={e=>session!.metadata.rating100=e.currentTarget.value?e.currentTarget.valueAsNumber:null}/></label>
            <div><Field label="Director" bind:value={session.metadata.director}/></div>
            <div><Field label="Code" bind:value={session.metadata.code}/></div>
          </div>
          <label>Description<textarea rows="4" bind:value={session.metadata.details}></textarea></label>
          <label><input type="checkbox" bind:checked={session.metadata.organized}/> Organized</label>
        {:else}
          <p>{row.organized?'Organized':'Not organized'} · {row.rating100===null?'Unrated':row.rating100+'/100'}</p>
          {#if row.urls.length}
            <h3>URLs</h3>
            {#each row.urls as url}
              <p>{#if safeSceneUrl(url)}<a href={url} target="_blank" rel="noopener noreferrer">{url}</a>{:else}Unsupported URL{/if}</p>
            {/each}
          {/if}
          {#if row.director}<p>Director · {row.director}</p>{/if}
          {#if row.code}<p>Code · {row.code}</p>{/if}
          {#if row.details}<p>{row.details}</p>{/if}
        {/if}
        <Metadata {row}>
          {#snippet performers()}
            {#each row.performers as person (person.id)}
              {@const linked=document?.characters.filter(c=>c.performerId===person.id)??[]}
              <div class="performer">
                <Card variant="character" list title={person.name} image={portrait(person)}
                  meta={'#'+person.id+' · '+(linked.map(c=>c.label).join(', ')||'No local character')}>
                  {#snippet art()}<Cover kind="character" id={'performer/'+person.id}/>{/snippet}
                </Card>
                {#if !linked.length && stored!==undefined}
                  <button disabled={!primary} aria-label={'Add '+person.name+' as character'}
                    onclick={()=>characterAction(view=>view.create(person))}>Add as character</button>
                {/if}
              </div>
            {:else}<p>None listed</p>{/each}
          {/snippet}
        </Metadata>
      {:else if session}
        <Characters bind:this={characters} bind:doc={session.draft} bind:people bind:uploads editing {video} working={value=>busy=value}/>
      {:else if stored}
        <Characters doc={stored} people={row.performers} {uploads} editing={false} {video} working={()=>{}}/>
      {:else if stored===null}
        <p>No local characters yet. Choose Edit scene to add one.</p>
      {/if}
    {/if}
  </fieldset>
  <footer>
    <small>Revision {document?.revision??0} · {statusSummary||'Not reviewed'}</small>

  </footer>
</div>
<Confirm bind:this={cancel} title="Discard scene edits?" action="Discard edits" confirm={reset}>
  <p>Discard all unsaved changes and captured frames for this scene?</p>
</Confirm>
<style>
  .editor,fieldset {min-width:0}
  .editor {container-type:inline-size}
  @container (max-width:410px) {
    .editor .tabs {display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  fieldset {margin:0;padding:0;border:0}
  .actions {display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;align-items:center}
  .performer {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}
  .performer :global(article) {flex:1 1 165px}
  .repair {margin:8px 0}
  button.edit {grid-column:-2/-1;grid-row:1;justify-self:end}
  footer {display:flex}
  .tabs,footer {flex-wrap:wrap;align-items:center;gap:4px}
  .tabs {display:flex;border-bottom:1px solid var(--line);margin-bottom:16px}
  .editor .tabs button,.editor .tabs button[aria-pressed]:enabled {
    background:none;border:0;border-bottom:2px solid transparent;border-radius:0;font-weight:600;
    padding:8px 6px;margin-bottom:-1px
  }
  .editor .tabs button[aria-pressed=true]:enabled {border-bottom-color:var(--accent)}
  footer {margin-top:16px;border-top:1px solid var(--line);padding-top:8px;justify-content:space-between}
  @media(max-width:900px){button.edit {grid-column:1}}
  .url {display:flex;align-items:center;gap:8px;margin-bottom:8px}
  .url input {margin:0}
  h3 {font-size:14px;margin:12px 0 4px}
  a {color:var(--accent)}
  .pair {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  @media(max-width:410px) {.pair {grid-template-columns:minmax(0,1fr)}}
  small {color:var(--sub)}
  label {display:block;margin:6px 0}
  textarea,input:not([type=checkbox]) {display:block;width:100%;margin-top:5px}
  p {white-space:pre-wrap;margin:8px 0}
</style>
