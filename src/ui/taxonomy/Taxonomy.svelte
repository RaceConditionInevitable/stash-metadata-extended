<script lang="ts">
  import { onMount,tick } from 'svelte'
  import { ZodError } from 'zod'
  import { detailId } from '../../plugin/routes'
  import { indexSnapshot,plan,type Edit,type Snapshot } from '../../core/taxonomy'
  import { stashTransport,taxonomyRepository } from '../../adapters/stash/taxonomy'
  import { all,categories,category,edit,manage,mappings,addTag,split,unclassified,view,withOrigin } from './routes'
  import { paths } from './catalog'
  import type {Upload} from '../../adapters/stash/artwork'
  import Catalog from './Catalog.svelte'
  import Browser from './Browser.svelte'
  import Manager from './Manager.svelte'
  import TagEditor from './TagEditor.svelte'
  import ReviewChanges from './ReviewChanges.svelte'
  import Notice from '../shared/Notice.svelte'
  import Confirm from '../shared/Confirm.svelte'

  let {hash,guard}:{hash:string,guard?:(dirty:boolean)=>void}=$props()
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
    busy=true
    try {
      upload=file
      const next=await repo.check(plan(data,change,instance,paths),instance)
      if(disposed)return
      proposal=next
      busy=false
      await tick()
      confirm?.show()
    } catch(error) {
      failure=message(error)
      await tick()
      container.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({block:'center'})
    } finally {busy=false}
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
        guard?.(false)
        const ids=new Set(base.tags.map(t=>t.id))
        const created=next.tags.filter(t=>!ids.has(t.id))
        location.hash=created.length===1?withOrigin(view(created[0].id),origin):all
      }
      if(hash===start && (route===manage || categoryEdit))
        location.hash=categoryEdit && next.categories.some(c=>c.id===categoryEdit)?category(categoryEdit):
          returnSource && next.categories.some(c=>c.id===returnSource.id)?origin:categories
      if(editing && hash===start) {
        guard?.(false)
        location.hash=withOrigin(view(editing),origin)
      }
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
              {#key hash}<TagEditor {instance} categories={data.categories} {review} {guard} cancel={origin}
                primary={source?.kind==='leaf'?source.id:null}/>{/key}
            {:else if tag && (editing || viewing)}
              {#key hash}<TagEditor {tag} {instance} categories={data.categories} {review} {guard}
                initialEdit={!!editing} trail={index.trail} cancel={origin}
                editLink={withOrigin(edit(tag.id),origin)} cancelEdit={withOrigin(view(tag.id),origin)}
                backLabel={index.byId.get(detailId(origin,categories+'/view')??'')?.label??(origin===unclassified?'Uncategorized tags':'All Tags')}
                parents={tag.parents.map(id=>data?.tags.find(t=>t.id===id)?.name??id)}/>{/key}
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
          <Notice kind="conflict" message={'Assignment compatibility change: '+proposal.migrations.join(', ')+'. The save checks existing scenes and configuration again before writing.'}/>
          <label><input type="checkbox" bind:checked={approved}/> I reviewed the assignment compatibility impact</label>
        {/if}
      {/if}
    </Confirm>
  {/if}
</div>

<style>
  .taxonomy :global(a:not(.item)) { color:var(--accent) }
  .page { padding:var(--margin); display:grid; gap:12px; grid-template-columns:minmax(0,1fr); justify-items:start }
  .page :global(form) { width:100% }
  p { color:var(--sub); margin:8px 0 }
</style>
