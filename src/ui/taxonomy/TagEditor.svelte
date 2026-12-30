<script lang="ts">
  import {onDestroy,tick,untrack} from 'svelte'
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
  import Signatures,{type SignaturePreset} from './Signatures.svelte'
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
  let selected=$state(0),configure=$state(false),signaturePreset=$state<SignaturePreset>('Simple')
  let upload=$state.raw<Upload>(),working=$state(false),discard:Confirm
  let aliases=$state<string[]>(),aliasError=$state(false)
  let signaturesEditor=$state<Signatures>(),signatureTabs=$state<SignatureTabs>()
  let disposed=false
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
  const currentImage=$derived(tag && ext.artwork===(tag.extension?.artwork??null)?nativeImage(tag):undefined)
  const source=$derived(upload?png+upload.data:currentImage??image(ext.artwork??ext.catalogKey))
  $effect(()=>guard?.(dirty))
  onDestroy(()=>{disposed=true;guard?.(false)})
  function resolveSignature(count:number,index:number){return count>0?Math.min(Math.max(0,Math.trunc(index)),count-1):0}
  $effect(()=>{const next=resolveSignature(ext.signatures.length,selected);if(next!==selected)selected=next})
  let previous=untrack(()=>tag)
  $effect(()=>{
    if(!tag || tag===previous)return
    previous=tag
    untrack(()=>{
      initial=structuredClone(tag!)
      initialExtension=structuredClone(tag?.extension??newExtension(instance,initial.id))
      draft=structuredClone(initial);ext=structuredClone(initialExtension)
      selected=resolveSignature(ext.signatures.length,selected)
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
  function signatureRemoved(){
    const route=location.hash
    void tick().then(()=>{
      if(disposed||location.hash!==route||!signatureTabs) return
      signatureTabs.focusActive()
    })
  }
</script>

<div class="tag-detail smx-page">
  {#if tag}<a class="smx-action-link" href={cancel}>← Back to {backLabel}</a>{:else}<a class="smx-action-link" href={cancel}>Cancel</a>{/if}
  {#if tag}
    <header>
      <div class="art smx-media-well smx-media-well--square"><Picture alt={tag.name} src={source} fallback={{kind:'tag',id:tag.id}}/></div>
      <div class="identity"><h1 tabindex="-1" class="smx-page-title">{draft.name||tag.name}</h1>
        <small class="smx-meta">{ext.primary?(trail?.(ext.primary)??[]).map(c=>c.label).join(' / '):'Uncategorized'}</small>
        <small class="smx-meta">{tag.extension||configure?ext.signatures.length+' assignment signature'+(ext.signatures.length===1?'':'s'):'No configured signature'}{dirty?' · Unsaved changes':editing?' · Editing':''}</small>
      </div>
      <div class="actions smx-actions">
        {#if editing}
          {#if dirty}<button type="button" class="smx-button--danger" onclick={()=>discard.show()}>Discard changes</button>{/if}
          <button type="button" class="smx-button--success" disabled={!dirty||working||!draft.name.trim()} onclick={preview}>Review changes</button>
        {:else}
          {#if editHref}<a class="smx-button-link" href={editHref}>Edit tag</a>{/if}
          <button type="button" class="smx-button--success" disabled={!dirty||working||!draft.name.trim()} onclick={preview}>Review changes</button>
        {/if}
      </div>
    </header>
  {/if}
  <nav class="smx-tablist" aria-label="Tag detail sections">
    {#each tag?sectionNames:sectionNames.slice(0,3) as name}<button type="button" class="smx-tab" aria-current={section===name?'page':undefined} onclick={()=>switchSection(name)}>{name}</button>{/each}
  </nav>
  {#if section==='Overview'}
    {#if editing}
      <div class="overview">
        <section class="smx-section">
          <div class="row smx-section-head"><h2 class="smx-section-title">Tag metadata</h2>
            {#if initialEdit&&cancelEdit}<a class="smx-action-link" href={cancelEdit}>Cancel</a>{/if}
          </div>
          <Field label="Tag name" required bind:value={draft.name}/>
          <label class="smx-field"><span class="smx-label">Description</span><textarea rows="3" value={draft.description??''} oninput={e=>draft.description=e.currentTarget.value}></textarea></label>
          <Artwork tag bind:upload bind:working native={currentImage} bind:value={ext.artwork}/>
          {#if tag}<p>Aliases · {aliasError?'Unavailable':aliases?.join(', ')||'None'}</p>{/if}
        </section>
        <section class="smx-section">
          <div class="smx-section-head"><h2 class="smx-section-title">Category membership</h2></div>
          <Links {categories} bind:primary={ext.primary} bind:secondary={ext.secondary}/>
        </section>
      </div>
    {:else}
      <div class="overview">
        <section class="smx-section">
          <div class="row smx-section-head"><h2 class="smx-section-title">Assignment summary</h2></div>
          <p>{draft.description||'No description'}</p>
          <p>Aliases · {aliasError?'Unavailable':aliases===undefined?'Loading…':aliases.join(', ')||'None'}</p>
          {#if tag?.extension||configure}
            <p class="signature-summary">{ext.signatures.map((s,i)=>signatureLabel(s,i)).join('; ')}</p>
          {:else}<p>No assignment definition configured.</p>{/if}
          <details class="smx-disclosure"><summary>Native details</summary>
            <p>Native tag {tag?.id} · {parents?.join(', ')||'No genre parents'}</p>
            <p>Instance · {tag?.extension?.instanceId??'No extension yet'}</p>
            {#if tag?.extension}<p>Edit revision {ext.revision} · Assignment compatibility revision {ext.definitionRevision}</p>{/if}
          </details>
        </section>
        <section class="smx-section">
          <div class="smx-section-head"><h2 class="smx-section-title">Categories</h2></div>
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
    <SignatureTabs bind:this={signatureTabs} signatures={ext.signatures} bind:selected
      add={editing&&section==='Assignment definition'?()=>signaturesEditor?.openAdd():undefined}>
      {#snippet panel(index)}
        {#if section==='Assignment definition'}
          <Signatures bind:this={signaturesEditor} bind:values={ext.signatures} bind:selected {editing}
            bind:preset={signaturePreset} onremoved={signatureRemoved}/>
        {:else if ext.signatures[index]}
          {#key index}<RelationshipLanguage signature={ext.signatures[index]!} tag={draft.name} {editing}/>{/key}
        {/if}
      {/snippet}
    </SignatureTabs>
  {:else}
    <p>This native tag does not have an assignment definition yet.</p>
    {#if editing}<button onclick={()=>{configure=true;section='Assignment definition'}}>Configure assignment</button>{/if}
  {/if}
  {#if !tag}<div class="actions create">
    <button type="button" class="smx-button--success" disabled={working||!draft.name.trim()} onclick={preview}>Review changes</button>
  </div>{/if}
</div>
<Confirm bind:this={discard} title="Discard tag changes?" action="Discard changes" tone="danger" confirm={reset}>
  <p>Discard all staged changes to this tag.</p>
</Confirm>

<style>
  .tag-detail{width:100%;min-width:0;overflow-wrap:anywhere}
  header{display:grid;grid-template-columns:104px minmax(0,1fr) auto;gap:var(--space-3);align-items:center;margin:10px 0}
  .art{width:104px}
  .identity{display:grid;gap:var(--space-1);min-width:0}
  .identity .smx-meta{display:block}
  h1{margin:0}
  h2{margin:0}
  nav{flex-wrap:wrap;margin:var(--space-2) 0 var(--space-3)}
  .overview{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4);align-items:start}
  .overview section{min-width:0}.signature-summary{color:var(--ink)}
  .category-cards{margin-top:var(--space-2);max-width:760px}
  label{margin:var(--space-2) 0}textarea{width:100%;font:inherit}
  .create{margin-top:var(--space-3)}
  details{margin-top:var(--space-2)}
  @media(max-width:680px){
    .overview{grid-template-columns:1fr}
    header{grid-template-columns:76px minmax(0,1fr);gap:var(--space-2)}.art{width:76px}
    header .actions{grid-column:1/-1}
  }
</style>
