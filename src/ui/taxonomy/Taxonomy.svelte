<script lang="ts">
  import { onMount,tick } from 'svelte'
  import { ZodError } from 'zod'
  import { detailId } from '../../plugin/routes'
  import { indexSnapshot,links,plan,type Edit,type Snapshot } from '../../core/taxonomy'
  import { stashTransport,taxonomyRepository } from '../../adapters/stash/taxonomy'
  import { all,categories,category,edit,manage,mappings,addTag,split,unclassified,view,withOrigin } from './routes'
  import { image,paths } from './catalog'
  import {nativeImage,type Upload} from '../../adapters/stash/artwork'
  import Picture from './Picture.svelte'
  import Catalog from './Catalog.svelte'
  import Browser from './Browser.svelte'
  import Manager from './Manager.svelte'
  import TagEditor from './TagEditor.svelte'
  import ReviewChanges from './ReviewChanges.svelte'
  import Notice from '../shared/Notice.svelte'
  import Confirm from '../shared/Confirm.svelte'

  let {hash}:{hash:string}=$props()
  let address=$derived(split(hash))
  let route=$derived(address.route)
  let origin=$derived(address.origin)
  const viewing=$derived(detailId(route,all+'/view'))
  const editing=$derived(detailId(route,all+'/edit'))
  const categoryEdit=$derived(detailId(route,categories+'/edit'))
  const folder=$derived(detailId(route,categories+'/view'))
  let data=$state.raw<Snapshot>()
  let index=$derived(data?indexSnapshot(data,paths):undefined)
  const original=$derived(categoryEdit?index?.byId.get(categoryEdit):undefined)
  const source=$derived(index?.byId.get(detailId(origin,categories+'/view')??''))
  const tag=$derived(data?.tags.find(t=>t.id===(editing??viewing)))
  const browse=$derived(route===all || route===categories || route===unclassified || (!!folder && index?.byId.has(folder)))
  const firstInstance=crypto.randomUUID()
  let instance=$derived(data?.registry.instanceId??firstInstance)

  let failure=$state('')
  let saved=$state('')
  let busy=$state(false)
  let stale=$state(false)
  let upload:Upload|undefined
  let proposal=$state.raw<ReturnType<typeof plan>>()
  let confirm=$state<Confirm>()
  let recovery=$state<'resume'|'abandon'>('resume')
  let approved=$state(false)
  let container:HTMLElement
  let controller:AbortController|undefined
  let disposed=false
  const repo=taxonomyRepository(stashTransport(),paths)

  function message(error:unknown) {
    if(error instanceof ZodError) return error.issues.slice(0,4).map(i=>i.path.join('.')+' '+i.message).join(' · ')
    return error instanceof Error?error.message:'Cannot verify the taxonomy.'
  }
  async function load() {
    controller?.abort()
    const active=new AbortController()
    controller=active
    failure=''
    saved=''
    stale=false
    data=undefined
    try {
      const snapshot=await taxonomyRepository(stashTransport(active.signal),paths).read()
      if(!active.signal.aborted) data=snapshot
    } catch(error) {
      if(!active.signal.aborted) failure=message(error)
    }
  }
  onMount(()=>{
    void load()
    return ()=>{disposed=true;controller?.abort()}
  })
  $effect(()=>{
    const key=route
    if(!data || browse) return
    void tick().then(()=>{
      if(!disposed && key===route) {
        container.querySelector<HTMLElement>('section.page h1')?.focus()
        window.scrollTo(0,0)
      }
    })
  })

  async function review(change:Edit,file?:Upload) {
    if(!data || busy) return
    if(stale) {
      window.scrollTo(0,0)
      return
    }
    approved=false
    saved=failure=''
    try {
      upload=file
      proposal=plan(data,change,instance,paths)
      await tick()
      confirm?.show()
    } catch(error) {
      failure=message(error)
      await tick()
      container.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({block:'center'})
    }
  }
  function reconcile(action:'resume'|'abandon'){
    recovery=action
    approved=false
    confirm?.show()
  }
  async function commit() {
    if(!data || busy) return
    const base=data
    const start=hash
    const returnSource=source
    busy=true
    saved=failure=''
    try {
      const next=base.registry.pending?await repo.recover(base,recovery):await repo.save(base,proposal!,instance,upload)
      if(disposed) return
      data=next
      upload=undefined
      proposal=undefined
      stale=false
      saved=base.registry.pending && recovery==='abandon'?'Pending operation closed. Verified updates retained.':'Changes saved and verified.'
      if(hash===start && route===addTag) {
        const ids=new Set(base.tags.map(t=>t.id))
        const created=next.tags.filter(t=>!ids.has(t.id))
        location.hash=created.length===1?withOrigin(view(created[0].id),origin):all
      }
      if(hash===start && (route===manage || categoryEdit))
        location.hash=categoryEdit && next.categories.some(c=>c.id===categoryEdit)?category(categoryEdit):
          returnSource && next.categories.some(c=>c.id===returnSource.id)?origin:categories
      if(editing && hash===start) location.hash=withOrigin(view(editing),origin)
      window.scrollTo(0,0)
    } catch(error) {
      failure=message(error)+' Save not verified. Check the latest server state before trying again.'
      if(proposal?.create) failure+=' A native tag may already exist. Check All Tags before retrying.'
      stale=true
      window.scrollTo(0,0)
    } finally {busy=false}
  }
</script>

<div class="taxonomy" bind:this={container}>
  {#if failure}
    <Notice kind="error" message={failure} retry={!data?load:undefined} dismiss={data&&!stale?()=>failure='':undefined}/>
    {#if stale}
      <button onclick={load}>Discard local draft and reload for review</button>
      {#if proposal && data}
        <details><summary>Copy proposed changes before reloading</summary>
          <ReviewChanges base={data} {proposal}/>
        </details>
      {/if}
    {/if}
  {/if}
  {#if saved}<Notice kind="success" message={saved} dismiss={()=>saved=''}/>{/if}
  {#if busy}<Notice kind="loading" message="Saving and checking server state…"/>{/if}
  {#if !data || !index}
    <section class="page">
      <h1>{route.startsWith(categories)?'Categories':'All Tags'}</h1>
      {#if !failure}<Notice kind="loading" message="Reading categories and native tags…"/>{/if}
    </section>
  {:else}
    {@const pending=data.registry.pending}
    <div inert={busy}>
      {#if pending}
        <section class="page">
          <h1 tabindex="-1">Pending taxonomy changes</h1>
          <Notice kind="conflict" message="A previous save was interrupted. Compare the planned changes before continuing."/>
          <ReviewChanges base={data} proposal={pending}/>
          <button onclick={()=>reconcile('resume')}>Review remaining updates</button>
          <button onclick={()=>reconcile('abandon')}>Keep server state and close operation</button>
        </section>
      {:else}
        <div hidden={!browse}>
          <Browser {data} {index} route={browse?route:origin} {instance} {review} shown={!!browse}/>
        </div>
        {#if !browse}
          <section class="page">
            {#if route===mappings}
              <h1 tabindex="-1">Catalog mappings</h1>
              <a href={all}>← All Tags</a>
              {#key data.registry.revision}<Catalog {data} {index} {instance} {review}/>{/key}
            {:else if route===manage || original}
              <h1 tabindex="-1">{original?'Edit '+original.label:'Add category'}</h1>
              <a href={source?origin:categories}>← {source?.label??'Categories'}</a>
              {#key hash}<Manager categories={data.categories} {original} parent={!original && source?.kind==='branch'?source.id:null} {review}/>{/key}
            {:else if route===addTag}
              <h1 tabindex="-1">Add tag</h1>
              {#key hash}<TagEditor {instance} categories={data.categories} {review} cancel={origin}
                primary={source?.kind==='leaf'?source.id:null}/>{/key}
            {:else if tag && editing}
              <h1 tabindex="-1">Edit {tag.name}</h1>
              {#key tag}<TagEditor {tag} {instance} categories={data.categories} {review}
                cancel={withOrigin(view(tag.id),origin)}/>{/key}
            {:else if tag && viewing}
              {@const ext=tag.extension}
              {@const src=nativeImage(tag)??image(ext?.artwork)}
              <a href={origin}>← Back to {index.byId.get(detailId(origin,categories+'/view')??'')?.label??
                (origin===unclassified?'Uncategorized tags':'All Tags')}</a>
              <div class="detail">
                {#if src}<Picture alt={tag.name} {src}/>{:else}<div class="missing">No image</div>{/if}
                <div>
                  <h1 tabindex="-1">{tag.name}</h1>
                  <p>{tag.description||'No description'}</p>
                  <a class="action" href={withOrigin(edit(tag.id),origin)}>Edit tag</a>
                  <h2>Memberships</h2>
                  {#each ext?links(ext):[] as leaf,i}
                    <p>{i?'Secondary':'Primary'} ·
                      {#each index.trail(leaf) as c,j}
                        {j?' / ':''}<a href={category(c.id)}>{c.label}</a>
                      {/each}
                    </p>
                  {:else}<p>{ext?'Unclassified':'Legacy · not yet classified'}</p>{/each}
                  <h2>Native tag {tag.id}</h2>
                  <p>Genre parents · {tag.parents.map(id=>data?.tags.find(t=>t.id===id)?.name??id).join(', ')||'None'}</p>
                  <p>Instance · {data.registry.instanceId??'No registry yet'}</p>
                  {#if ext}
                    <h2>Definition {ext.definitionRevision}</h2>
                    {#each ext.signatures as sig}
                      <h3>{sig.id} · {sig.intervalPolicy} intervals</h3>
                      {#each sig.slots as slot}
                        <p>{slot.label} ({slot.id}) · {slot.allowedTypes.join(', ')} · {slot.min}–{slot.max??'∞'}</p>
                      {/each}
                    {/each}
                  {/if}
                </div>
              </div>
            {:else}
              <h1 tabindex="-1">Record not found</h1>
              <a href={route.startsWith(categories)?categories:all}>Back to collection</a>
            {/if}
          </section>
        {/if}
      {/if}
    </div>
    <Confirm bind:this={confirm} title="Review changes" confirm={commit} action="Save changes"
      blocked={!!(pending || proposal?.migrations.length) && !approved}>
      {#if pending}
        <p>{recovery==='resume'?'Verify existing writes and apply only unchanged remaining records.':'Keep completed native writes. Discard unapplied changes and retain the current category registry.'}</p>
        <label><input type="checkbox" bind:checked={approved}/> I reviewed the interrupted operation</label>
      {:else if proposal}
        <ReviewChanges base={data} {proposal}/>
        {#if proposal.migrations.length}
          <Notice kind="conflict" message={'Migration review required for '+proposal.migrations.join(', ')+'. Existing assignments may need remapping. No scene will be migrated.'}/>
          <label><input type="checkbox" bind:checked={approved}/> I reviewed definition revisions and migration impact</label>
        {/if}
      {/if}
    </Confirm>
  {/if}
</div>

<style>
  .taxonomy :global(a:not(.item)) { color:var(--accent) }
  .page { padding:var(--margin); display:grid; gap:12px; grid-template-columns:minmax(0,1fr); justify-items:start }
  .page :global(form) { width:100% }
  .detail { display:grid; grid-template-columns:min(35%,300px) minmax(0,1fr); width:100%; gap:16px }
  .missing { width:100%; aspect-ratio:1 }
  .missing { display:grid; place-items:center; background:var(--raised); color:var(--sub) }
  .action { display:inline-block; padding:6px 12px; border:1px solid var(--edge); text-decoration:none }
  .detail h2 { margin-top:16px }
  p { color:var(--sub); margin:8px 0 }
  @media(max-width:600px){ .detail { grid-template-columns:minmax(0,1fr) } }
</style>
