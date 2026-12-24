<script lang="ts">
  import {onDestroy,untrack} from 'svelte'
  import {equal,links,newExtension,type Tag,type Category,type Edit} from '../../core/taxonomy'
  import {adapter} from '../../adapters/stash/probe'
  import {stashTransport} from '../../adapters/stash/taxonomy'
  import {nativeImage,png,type Upload} from '../../adapters/stash/artwork'
  import Field from '../shared/Field.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Card from '../shared/Card.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Artwork from './Artwork.svelte'
  import Links from './Links.svelte'
  import Signatures from './Signatures.svelte'
  import SignatureTabs from './SignatureTabs.svelte'
  import RelationshipLanguage from './RelationshipLanguage.svelte'
  import TagUsage from './TagUsage.svelte'
  import Picture from './Picture.svelte'
  import {image} from './catalog'
  import {category} from './routes'
  import {signatureLabel} from './signatureHelpers'

  let {tag,categories,instance,review,cancel,backLabel='All Tags',primary=null,initialEdit=false,guard,trail,parents,editLink,cancelEdit}:
    {tag?:Tag,primary?:string|null,categories:Category[],instance:string,
      review:(edit:Edit,upload?:Upload)=>void,cancel:string,backLabel?:string,initialEdit?:boolean,
      guard?:(dirty:boolean)=>void,trail?:(id:string)=>Category[],parents?:string[],editLink?:string,cancelEdit?:string}=$props()
  const sectionNames=['Overview','Assignment definition','Relationship language','Usage'] as const
  type Section=typeof sectionNames[number]
  function initialSection():Section {
    const raw=window.location.hash.split('?')[1]
    const value=new URLSearchParams(raw).get('section')
    return sectionNames.find(name=>name===value)??'Overview'
  }
  let section=$state<Section>(untrack(initialSection))
  let selected=$state(0),configure=$state(false)
  let upload=$state.raw<Upload>(),working=$state(false),discard:Confirm
  let aliases=$state<string[]>(),aliasError=$state(false)
  let signaturesEditor=$state<Signatures>()
  const editing=$derived(initialEdit||!tag)
  const editHref=$derived.by(()=>{
    if(!editLink) return undefined
    if(section==='Overview') return editLink
    return editLink+(editLink.includes('?')?'&':'?')+'section='+encodeURIComponent(section)
  })
  let initial=$state.raw(untrack(()=>structuredClone(tag??{id:crypto.randomUUID(),stamp:'new',name:'',description:'',parents:[],extension:null})))
  let initialExtension=$state.raw(untrack(()=>structuredClone(tag?.extension??{...newExtension(instance,initial.id),primary})))
  let draft=$state<Tag>(untrack(()=>structuredClone(initial)))
  let ext=$state(untrack(()=>structuredClone(initialExtension)))
  const dirty=$derived(configure||!equal(initial,draft)||!equal(initialExtension,ext))
  const sig=$derived(ext.signatures[selected]??ext.signatures[0])
  const currentImage=$derived(tag && ext.artwork===(tag.extension?.artwork??null)?nativeImage(tag):undefined)
  const source=$derived(upload?png+upload.data:currentImage??image(ext.artwork??ext.catalogKey))
  $effect(()=>guard?.(dirty))
  onDestroy(()=>guard?.(false))
  $effect(()=>{if(selected>=ext.signatures.length)selected=Math.max(0,ext.signatures.length-1)})
  let previous=untrack(()=>tag)
  $effect(()=>{
    if(!tag || tag===previous)return
    previous=tag
    untrack(()=>{
      initial=structuredClone(tag!)
      initialExtension=structuredClone(tag?.extension??newExtension(instance,initial.id))
      draft=structuredClone(initial);ext=structuredClone(initialExtension)
      selected=Math.min(selected,ext.signatures.length-1)
      upload=undefined;configure=false
    })
  })
  $effect(()=>{
    if(!tag)return
    const id=tag.id
    const controller=new AbortController()
    aliasError=false;aliases=undefined
    adapter(stashTransport(controller.signal))('TagAliases',{id}).then(({findTag})=>{
      if(controller.signal.aborted)return
      if(!findTag || findTag.id!==id) aliasError=true
      else aliases=findTag.aliases
    }).catch(()=>{if(!controller.signal.aborted)aliasError=true})
    return ()=>controller.abort()
  })
  function preview(){
    if(working || !draft.name.trim()) return
    const value={...$state.snapshot(draft),name:draft.name.trim(),extension:$state.snapshot(ext)}
    review(tag?{type:'tags',values:[value]}:{type:'create',value},upload)
  }
  function reset(){
    draft=structuredClone(initial);ext=structuredClone(initialExtension)
    upload=undefined;configure=false;selected=0
  }
  function switchSection(next:Section){section=next}
</script>

<div class="tag-detail">
  {#if tag}<a href={cancel}>← Back to {backLabel}</a>{:else}<a href={cancel}>Cancel</a>{/if}
  {#if tag}
    <header>
      <div class="art"><Picture alt={tag.name} src={source} fallback={{kind:'tag',id:tag.id}}/></div>
      <div class="identity"><h1 tabindex="-1">{draft.name||tag.name}</h1>
        <small>{ext.primary?(trail?.(ext.primary)??[]).map(c=>c.label).join(' / '):'Uncategorized'}</small>
        <small>{tag.extension||configure?ext.signatures.length+' assignment signature'+(ext.signatures.length===1?'':'s'):'No configured signature'}{dirty?' · Unsaved changes':editing?' · Editing':''}</small>
      </div>
      <div class="actions">
        {#if editing}
          {#if dirty}<button type="button" class="danger" onclick={()=>discard.show()}>Discard changes</button>{/if}
          <button type="button" class="success" disabled={!dirty||working||!draft.name.trim()} onclick={preview}>Review changes</button>
        {:else}
          {#if editHref}<a class="action edit" href={editHref}>Edit tag</a>{/if}
          <button type="button" class="success" disabled={!dirty||working||!draft.name.trim()} onclick={preview}>Review changes</button>
        {/if}
      </div>
    </header>
  {/if}
  <nav aria-label="Tag detail sections">
    {#each tag?sectionNames:sectionNames.slice(0,3) as name}<button class="tab" aria-current={section===name?'page':undefined} onclick={()=>switchSection(name)}>{name}</button>{/each}
  </nav>
  {#if section==='Overview'}
    {#if editing}
      <div class="overview">
        <section>
          <div class="row"><h2>Tag metadata</h2>
            {#if initialEdit&&cancelEdit}<a href={cancelEdit}>Cancel</a>{/if}
          </div>
          <Field label="Tag name" required bind:value={draft.name}/>
          <label>Description<textarea rows="3" value={draft.description??''} oninput={e=>draft.description=e.currentTarget.value}></textarea></label>
          <Artwork tag bind:upload bind:working native={currentImage} bind:value={ext.artwork}/>
          {#if tag}<p>Aliases · {aliasError?'Unavailable':aliases?.join(', ')||'None'}</p>{/if}
        </section>
        <section>
          <h2>Category membership</h2>
          <Links {categories} bind:primary={ext.primary} bind:secondary={ext.secondary}/>
        </section>
      </div>
    {:else}
      <div class="overview">
        <section>
          <div class="row"><h2>Assignment summary</h2></div>
          <p>{draft.description||'No description'}</p>
          <p>Aliases · {aliasError?'Unavailable':aliases===undefined?'Loading…':aliases.join(', ')||'None'}</p>
          {#if tag?.extension||configure}
            <p class="signature-summary">{ext.signatures.map((s,i)=>signatureLabel(s,i)).join('; ')}</p>
          {:else}<p>No assignment definition configured.</p>{/if}
          <details><summary>Native details</summary>
            <p>Native tag {tag?.id} · {parents?.join(', ')||'No genre parents'}</p>
            <p>Instance · {tag?.extension?.instanceId??'No extension yet'}</p>
            {#if tag?.extension}<p>Edit revision {ext.revision} · Assignment compatibility revision {ext.definitionRevision}</p>{/if}
          </details>
        </section>
        <section>
          <h2>Categories</h2>
          {#if links(ext).length}
            <div class="category-cards">
              <MediaGrid size={160}>
                {#each links(ext) as leaf}
                  {@const row=categories.find(c=>c.id===leaf)}
                  {#if row}
                    {@const path=trail?.(leaf)?.map(c=>c.label).join(' / ')}
                    <Card variant="category" title={row.label} meta={ext.primary===leaf?'Primary category':'Secondary category'}
                      href={category(row.id)} description={path}>
                      {#snippet art()}<Picture src={image(row.artwork)} fallback={{kind:'tag',id:'category/'+row.id}}/>{/snippet}
                    </Card>
                  {:else}<p>Unknown category · {leaf}</p>{/if}
                {/each}
              </MediaGrid>
            </div>
          {:else}<p>No organizational category assigned.</p>{/if}
        </section>
      </div>
    {/if}
  {:else if section==='Usage' && tag}
    <TagUsage {tag} {instance}/>
  {:else if tag?.extension||(configure&&editing)||!tag}
    <SignatureTabs signatures={ext.signatures} bind:selected
      add={editing&&section==='Assignment definition'?()=>signaturesEditor?.openAdd():undefined}/>
    <div id="signature-tabpanel" role="tabpanel" aria-label={section}>
      {#if section==='Assignment definition'}
        <Signatures bind:this={signaturesEditor} bind:values={ext.signatures} bind:selected {editing}/>
      {:else if sig}
        {#key selected}<RelationshipLanguage signature={sig} tag={draft.name} {editing}/>{/key}
      {/if}
    </div>
  {:else}
    <p>This native tag does not have an assignment definition yet.</p>
    {#if editing}<button onclick={()=>{configure=true;section='Assignment definition'}}>Configure assignment</button>{/if}
  {/if}
  {#if !tag}<div class="actions create">
    <button type="button" class="success" disabled={working||!draft.name.trim()} onclick={preview}>Review changes</button>
  </div>{/if}
</div>
<Confirm bind:this={discard} title="Discard tag changes?" action="Discard changes" tone="danger" confirm={reset}>
  <p>Discard all staged changes to this tag.</p>
</Confirm>

<style>
  .tag-detail{width:100%;min-width:0;overflow-wrap:anywhere}
  header{display:grid;grid-template-columns:104px minmax(0,1fr) auto;gap:12px;align-items:center;margin:10px 0}
  .row,.actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .row{justify-content:space-between}
  .action{padding:6px 10px;border:1px solid var(--edge);text-decoration:none;color:var(--ink)}
  .actions button.success,.actions a.edit{min-height:var(--control)}
  .actions button.success{color:var(--success);border-color:var(--success);background:color-mix(in srgb,var(--success) 14%,var(--panel))}
  .actions button.success:hover:enabled{color:var(--success);border-color:var(--success)}
  .actions button.danger{color:var(--danger);border-color:var(--danger);background:color-mix(in srgb,var(--danger) 14%,var(--panel))}
  .actions button.danger:hover:enabled{color:var(--danger);border-color:var(--danger)}
  .art{width:104px}.identity small{display:block;color:var(--sub)}
  h1{margin:0 0 4px}h2{font-size:17px;margin:0 0 6px}
  nav{display:flex;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:10px 0 12px}
  nav button.tab{border:0;border-radius:0;border-bottom:2px solid transparent;background:transparent}
  nav button.tab[aria-current]{border-bottom-color:var(--accent);color:var(--accent)}
  .overview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start}
  .overview section{min-width:0}.signature-summary{color:var(--ink)}
  .category-cards{margin-top:8px;max-width:760px}
  label{display:grid;gap:4px;margin:8px 0}textarea{width:100%;font:inherit}
  .create{margin-top:12px}
  details{margin-top:8px}summary{cursor:pointer}
  @media(max-width:680px){
    .overview{grid-template-columns:1fr}
    header{grid-template-columns:76px minmax(0,1fr);gap:8px}.art{width:76px}
    header .actions{grid-column:1/-1}
  }
</style>
