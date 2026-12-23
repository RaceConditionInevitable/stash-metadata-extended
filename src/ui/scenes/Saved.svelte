<script lang="ts">
  import {savedSearches,type Saved,type Query} from '../../adapters/stash/search'
  import Review from '../shared/Review.svelte'
  import {describeScope,describeCondition} from '../../core/search'
  import Field from '../shared/Field.svelte'
  import Notice from '../shared/Notice.svelte'
  import Confirm from '../shared/Confirm.svelte'

  let {query,onLoad}:{query?:Query,onLoad?:(query:Query)=>void}=$props()
  let registry=$state<Saved>(),name=$state(''),selected=$state(''),error=$state(''),busy=$state(false)
  let retry=$state(0),success=$state(''),confirm:Confirm
  let current=$derived(registry?.items.find(i=>i.id===selected))
  let action=$state('')
  $effect(()=>{
    retry
    const controller=new AbortController()
    error=''
    savedSearches(undefined,controller.signal).then(data=>registry=data).catch(()=>{
      if(!controller.signal.aborted) error='Unable to read saved searches. Check access and registry version.'
    })
    return ()=>controller.abort()
  })
  function summary(q:Query) {
    const group=q.advanced
    return [q.search,q.sort,...q.tags.map(t=>'Native tag · '+t.name),...q.performers.map(p=>'Performer · '+p.name),
      group.terms.length?[describeScope(group),group.terms.map(t=>describeCondition(t)).join(' '+group.op+' ')].join(' '):'']
      .filter(Boolean).join(' · ')
  }
  function review(next:string) {
    action=next
    confirm.show()
  }
  async function commit() {
    if(!registry||busy) return
    busy=true
    success=error=''
    const items=$state.snapshot(registry.items)
    const at=items.findIndex(i=>i.id===selected)
    if(action==='Delete') items.splice(at,1)
    else if(action==='Rename') items[at].name=name.trim()
    else if(query && action==='Update') items[at].query=$state.snapshot(query)
    else if(query) items.push({id:crypto.randomUUID(),name:name.trim(),query:$state.snapshot(query)})
    try {
      registry=await savedSearches({version:1,revision:registry.revision+1,items})
      success='Saved filters updated.'
      name=selected=''
    } catch {error='Save unverified. Reload the registry and review before retrying.'}
    finally {busy=false}
  }
  function apply(item:Query) {
    const {search,sort,advanced,tags,performers}=item
    const applied={tags,performers}
    const scenes=$state.snapshot({search,sort,advanced,editing:advanced,applied,draft:applied,page:1,limit:20,
      size:310,list:false,inspectOnClick:false,y:0,focus:'',fromSaved:true})
    history.pushState({scenes},'','#scenes')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
</script>
<section>
  {#if onLoad}<h2>Load Search</h2><p>Choose a saved search to replace the current search and filter draft.</p>
  {:else if !query}<h1>Saved Filters</h1><a href="#scenes">Browse scenes</a>{/if}
  {#if error}<Notice kind="error" message={error} retry={()=>{registry=undefined;selected='';retry++}}/>
  {:else if !registry}<Notice kind="loading" message="Reading saved searches…"/>
  {:else}
    {#if success}<Notice kind="success" message={success}/>{/if}
    {#if !query && !registry.items.length}<Notice kind="empty" message="Save a search from Scenes to reuse it here."/>{/if}
    <fieldset disabled={busy}>
      {#if query}
        <Field label="Search name" bind:value={name}/>
        <button disabled={!name.trim()||name.length>100||registry.items.length>=256} onclick={()=>review('Save')}>Save as new</button>
      {/if}
      {#each registry.items as item}
        <div>
          <strong>{item.name}</strong>
          <small>{summary(item.query)}</small><br/>
          {#if query}
            <button onclick={()=>{selected=item.id;review('Update')}}>Update</button>
          {:else if onLoad}
            <button onclick={()=>onLoad?.(item.query)} aria-label={'Load '+item.name}>Load</button>
          {:else}
            <button onclick={()=>apply(item.query)}>Apply</button>
            <button onclick={()=>{selected=item.id;name=item.name}}>Edit name</button>
            <button onclick={()=>{selected=item.id;review('Delete')}}>Delete</button>
            {#if selected===item.id}
              <Field label="New name" bind:value={name}/>
              <button disabled={!name.trim()||name.length>100} onclick={()=>review('Rename')}>Rename</button>
            {/if}
          {/if}
        </div>
      {/each}
    </fieldset>
  {/if}
  <Confirm bind:this={confirm} title={action+' search'} {action} confirm={commit}>
    <p>{action==='Save'?name:current?.name}{action==='Rename'?' → '+name:''}</p>
    {#if query}
      <Review changes={[{label:'Applied search and sort',before:action==='Update'&&current?summary(current.query):'New',after:summary(query)}]}/>
    {/if}
  </Confirm>
</section>
<style>
  section {padding:var(--margin);max-width:560px;overflow-wrap:anywhere}
  fieldset {border:0;min-width:0;padding:0}
  div {padding:12px 0;border-top:1px solid var(--line);margin-top:12px}
  small {color:var(--sub)}
  strong {display:block}
  button {margin:8px 4px 0 0}
</style>
