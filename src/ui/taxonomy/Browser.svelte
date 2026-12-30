<script lang="ts">
  import { tick } from 'svelte'
  import { newExtension,type Edit,type Snapshot,type indexLibrary } from '../../core/taxonomy'
  import { detailId } from '../../plugin/routes'
  import { all,categories,category,manage,mappings,addTag,edit,editCategory,unclassified,view,withOrigin } from './routes'
  import { image } from './catalog'
  import Picture from './Picture.svelte'
  import {nativeImage} from '../../adapters/stash/artwork'
  import Links from './Links.svelte'
  import Card from '../shared/Card.svelte'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Toolbar from '../shared/Toolbar.svelte'
  import Workspace from '../shared/Workspace.svelte'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Notice from '../shared/Notice.svelte'
  import ReferenceTree from '../shared/ReferenceTree.svelte'
  import {categoryChildren,categoryPath} from '../shared/taxonomyNavigation'
  import {usePreferences} from '../preferences'

  let {data,index,route,instance,review,shown}:{
    data:Snapshot,index:ReturnType<typeof indexLibrary>,route:string,instance:string,
    review:(edit:Edit)=>void,shown:boolean
  }=$props()
  const prefs=usePreferences()
  let workspace:Workspace
  let container:HTMLElement
  let heading=$state<HTMLHeadingElement>()
  const categoryId=$derived(detailId(route,categories+'/view'))
  const node=$derived(categoryId?index.byId.get(categoryId):undefined)
  const tree=$derived(route===categories || route.startsWith(categories+'/view/'))
  const folders=$derived(tree && node?.kind!=='leaf')
  const bulk=$derived(route===unclassified)
  const title=$derived(node?.label??(tree?'Categories':bulk?'Uncategorized tags':'All Tags'))
  let primary=$state<string|null>(null)
  let secondary=$state<string[]>([])
  let chosen=$state<string[]>([])
  $effect(()=>{
    const ids=new Set(data.tags.filter(t=>!t.extension?.primary).map(t=>t.id))
    if(chosen.some(id=>!ids.has(id))) chosen=chosen.filter(id=>ids.has(id))
  })
  type Item={id:string,title:string,description:string,meta:string,href:string,src?:string}
  function defaults(kind:'category'|'tag'){
    return {search:'',sort:'Default',list:prefs.preferences.values.browse[kind].view==='list',paged:false,page:1,filter:'',draft:'',selected:'',y:0,focus:''}
  }
  let views=$state<Record<string,ReturnType<typeof defaults>>>({})
  let current=$derived(views[route])
  let treeMode=$state(false)
  let trails=$state<Record<string,string[]>>({})
  const trail=$derived(node?categoryPath(data.categories,node.id,trails[node.id]):[])
  const navigationTags=$derived(data.tags.map(t=>({key:t.id,displayName:t.name,primaryCategoryId:t.extension?.primary??'uncategorized',secondaryCategoryIds:t.extension?.secondary??[]})))
  let sizes=$state({category:prefs.preferences.values.browse.category.size,tag:prefs.preferences.values.browse.tag.size})
  let kind=$derived(folders?'category' as const:'tag' as const)

  $effect(()=>{
    const key=route
    if(!shown) return
    if(!views[key]) views[key]=defaults(kind)
    void tick().then(()=>{
      if(!shown || key!==route) return
      const state=views[key]
      const target=Array.from(container.querySelectorAll<HTMLAnchorElement>('article a')).find(a=>a.hash===state.focus)
      ;(target??heading)?.focus({preventScroll:true})
      window.scrollTo(0,state.y)
    })
  })

  const items=$derived.by(()=>{
    if(!current) return []
    const selected=current.filter?index.members.get(current.filter):null
    const search=current.search.trim().toLowerCase()
    const rows:Item[]=[]
    if(folders) {
      const categories=search && !node ? data.categories :
        categoryChildren(data.categories,node?.id)
      for(const row of [...categories].sort((a,b)=>a.order-b.order || a.label.localeCompare(b.label) || a.id.localeCompare(b.id))) {
        const secondary=node && node.id!==row.primary
        rows.push({id:row.id,title:row.label,description:row.description,src:image(row.artwork),
          meta:row.kind+' · '+index.members.get(row.id)!.size+' tags'+(secondary?' · Secondary':''),
          href:category(row.id)})
      }
    } else {
      for(const tag of data.tags) {
        const ext=tag.extension
        if(bulk && ext?.primary) continue
        if(node && !index.members.get(node.id)?.has(tag.id)) continue
        if(current.filter==='uncategorized' && ext?.primary) continue
        if(selected && !selected.has(tag.id)) continue
        const secondary=node && node.id!==ext?.primary
        rows.push({id:tag.id,title:tag.name,description:tag.description??'',src:nativeImage(tag)??image(ext?.artwork),
          meta:(ext?.primary?index.byId.get(ext.primary)!.label:ext?'Uncategorized':'Uncategorized · Legacy')+
            (secondary?' · Secondary':ext?.secondary.length?' · +'+ext.secondary.length:'')+' · ID '+tag.id,
          href:withOrigin(view(tag.id),route)})
      }
    }
    const result=rows.filter(row=>[row.title,row.description,row.meta].join(' ').toLowerCase().includes(search))
    if(current.sort!=='Default') result.sort((a,b)=>(current.sort==='A–Z'?1:-1)*a.title.localeCompare(b.title)||a.id.localeCompare(b.id))
    return result
  })
  const pages=$derived(Math.max(1,Math.ceil(items.length/48)))
  const page=$derived(Math.min(current?.page??1,pages))
  const visible=$derived(current?.paged?items.slice((page-1)*48,page*48):items)
  const inspected=$derived(items.find(row=>row.id===current?.selected)??visible[0])
  function remember(row:Item){
    current.selected=row.id
    if(folders) {
      const next=index.byId.get(row.id)
      trails[row.id]=next&&categoryChildren(data.categories,node?.id).some(c=>c.id===next.id)?[...trail.map(c=>c.id),row.id]:index.trail(row.id).map(c=>c.id)
    }
    current.y=window.scrollY
    current.focus=row.href
  }
  function select(id:string){
    current.selected=id
    if(bulk) chosen=chosen.includes(id)?chosen.filter(v=>v!==id):[...chosen,id]
    else void workspace.show('Inspector')
  }
  function classify() {
    review({type:'tags',values:data.tags.filter(t=>chosen.includes(t.id)).map(t=>({
      ...t,extension:{...(t.extension??newExtension(instance,t.id)),primary,secondary:[...secondary]}
    }))})
  }
  function apply(key:string) {
    current.filter=current.draft=key
    current.page=1
  }
</script>

<div bind:this={container}>
  <Workspace bind:this={workspace} visible={shown}>
    {#snippet filters()}
      {#if folders}
        <p>Browse all tags below a category, including secondary links.</p>
        <a class="smx-action-link" href={all}>Filter All Tags by subtree →</a>
      {:else}
        <label class="smx-field"><span class="smx-label">Category subtree</span>
          <select bind:value={current.draft}>
            <option value="">All categories</option>
            <option value="uncategorized">Uncategorized</option>
            {#each data.categories as c}
              <option value={c.id}>{index.trail(c.id).map(r=>r.label).join(' / ')} · {c.id.slice(0,8)}</option>
            {/each}
          </select>
        </label>
        <button data-primary onclick={()=>apply(current.draft)}>Apply</button>
        <button onclick={()=>apply('')}>Clear</button>
      {/if}
    {/snippet}
    {#snippet inspector()}
      {#if inspected}
        {@const row=inspected}
        <div class="smx-inspector-art smx-inspector-art--square smx-media-well smx-media-well--square">
          <Picture src={row.src} fallback={{kind:'tag',id:folders?'category/'+row.id:row.id}}/>
        </div>
        <h2 class="smx-section-title">{row.title}</h2>
        <p class="smx-meta">{row.meta}</p>
        {#if row.description}<p>{row.description}</p>{/if}
        <div class="smx-actions">
          <a class="smx-button-link" href={folders?withOrigin(editCategory(row.id),route):withOrigin(edit(row.id),route)}>Edit {folders?'category':'tag'}</a>
          <a class="smx-button-link smx-button-link--primary" href={row.href} onclick={()=>remember(row)}>Open details →</a>
        </div>
      {:else}<Notice kind="empty" message="No matching items."/>{/if}
    {/snippet}
    {#if current}
      <section class="smx-page">
        {#if node}
          <Breadcrumbs ancestors={[{label:'Categories',href:categories},...trail.slice(0,-1).map(c=>({label:c.label,href:category(c.id)}))]} current={node.label}/>
        {/if}
        <header class="smx-page-head">
          <div class="smx-title-block">
            <div class="smx-title-row">
              <h1 tabindex="-1" bind:this={heading} class="smx-page-title">{title}</h1>
              <span class="smx-meta smx-numeric">{items.length} items</span>
            </div>
          </div>
          <div class="smx-actions actions">
            <a class="smx-action-link" href={tree?all:categories}>{tree?'All Tags':'Categories'}</a>
            {#if !tree}<a class="smx-action-link" href={bulk?all:unclassified}>{bulk?'All Tags':'Uncategorized tags'}</a>{/if}
            {#if route===all}<a class="smx-action-link" href={mappings}>Catalog mappings</a>{/if}
            {#if node}<a class="smx-button-link" href={withOrigin(editCategory(node.id),route)}>Edit category</a>{/if}
            {#if folders}
              <a class="smx-button-link smx-button-link--primary" href={withOrigin(manage,route)}><span aria-hidden="true">+ </span>Add category</a>
            {:else}
              <a class="smx-button-link smx-button-link--primary" href={withOrigin(addTag,route)}><span aria-hidden="true">+ </span>Add tag</a>
            {/if}
          </div>
        </header>
        {#if node}
          <p class="smx-meta">{node.description} · {index.members.get(node.id)?.size} distinct tags</p>
          {#if node.secondary.length}<p class="smx-meta">Also under
            {#each node.secondary as id}<a class="smx-action-link" href={category(id)}>{index.byId.get(id)?.label}</a> {/each}
          </p>{/if}
        {/if}
        <Toolbar label={title} bind:search={current.search} bind:sort={current.sort} bind:paged={current.paged}
          bind:list={current.list} bind:size={sizes[kind]} count={current.filter?1:0}
          filters={()=>workspace.show('Filters')} inspect={()=>workspace.show('Inspector')}>
          {#snippet options()}
            {#if tree}<button aria-pressed={!treeMode} onclick={()=>treeMode=false}>Visual</button><button aria-pressed={treeMode} onclick={()=>treeMode=true}>Tree</button>{/if}
          {/snippet}
        </Toolbar>
        {#if current.filter || current.search}
          <div class="smx-applied" role="group" aria-label="Applied filters and search">
            {#if current.search}<button onclick={()=>{current.search='';current.page=1}}>Search · {current.search} ×</button>{/if}
            {#if current.filter}<button onclick={()=>apply('')}>{index.byId.get(current.filter)?.label??'Uncategorized'} ×</button>{/if}
            <button onclick={()=>{current.search='';apply('')}}>Clear all</button>
          </div>
        {/if}
        {#if bulk && items.length}
          <fieldset>
            <legend>Assign selected tags · {chosen.length} selected</legend>
            <div class="smx-actions">
              <button onclick={()=>chosen=visible.map(row=>row.id)}>Select visible</button>
              <button onclick={()=>chosen=[]}>Clear selection</button>
            </div>
            <Links categories={data.categories} bind:primary bind:secondary/>
            <button data-primary disabled={!chosen.length} onclick={classify}>Review assignment</button>
          </fieldset>
        {/if}
        {#if tree}
          <div hidden={!treeMode||!!current.search.trim()}>
            <ReferenceTree collection kind="category" selected={categoryId??''} activePath={trail.map(c=>c.id)} categories={data.categories} definitions={navigationTags}
              changePath={path=>{trails[path.at(-1)!]=path}} change={id=>{location.hash=category(id)}}/>
          </div>
        {/if}
        {#if folders&&treeMode&&!current.search.trim()}
          {#if !items.length}<Notice kind="empty" message="No categories here. Use Add category to add one."/>{/if}
        {:else if items.length}
          <MediaGrid size={sizes[kind]} list={current.list}>
            {#each visible as row (row.id)}
              {#snippet art()}<Picture src={row.src} fallback={{kind:'tag',id:folders?'category/'+row.id:row.id}}/>{/snippet}
              <Card variant={kind} title={row.title} meta={row.meta} description={row.description}
                href={row.href} open={()=>remember(row)} list={current.list} select={()=>select(row.id)}
                selected={bulk?chosen.includes(row.id):current.selected===row.id}
                art={art}/>
            {/each}
          </MediaGrid>
        {:else}
          <Notice kind="empty" message={current.search||current.filter?'No matching items.':folders?'No categories here. Use Add category to add one.':bulk?'No unassigned tags.':'No tags here.'}/>
        {/if}
        {#if current.paged}
          <div class="smx-pager">
            <button disabled={page===1} onclick={()=>current.page=page-1}>Previous</button>
            <span class="smx-meta smx-numeric">Page {page} of {pages}</span>
            <button disabled={page===pages} onclick={()=>current.page=page+1}>Next</button>
          </div>
        {/if}
      </section>
    {/if}
  </Workspace>
</div>

<style>
  .actions { justify-content:flex-end }
  .smx-page > p { margin:0; overflow-wrap:anywhere }
  fieldset { display:grid; min-width:0; gap:var(--space-2); margin:0; border:var(--border-width) solid var(--line); padding:var(--space-3); max-width:760px }
  @media(max-width:700px){.actions { justify-content:flex-start }}
</style>
