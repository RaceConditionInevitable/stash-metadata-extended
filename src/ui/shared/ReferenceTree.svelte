<script lang="ts">
  import {tick,untrack} from 'svelte'
  import type {Category} from '../../core/taxonomy'
  import {compatibleCategories} from '../../core/taxonomy'
  import type {Definition} from '../../core/model'
  import Picture from '../taxonomy/Picture.svelte'
  import {image} from '../taxonomy/catalog'
  import {categoryChildren,primaryPath} from './taxonomyNavigation'
  import MediaGrid from './MediaGrid.svelte'

  let {kind,selected,change,categories,definitions,selectedTags=[],changeTag,artwork=[],showArtwork=true,showKeys=true,showEligibleList=true,eligibleKeys,includeDescendants=true,collection=false,changePath,activePath=[],startVisual=false}:{
    kind:'category'|'tag'|'question'|'selection',collection?:boolean,activePath?:string[],changePath?:(path:string[])=>void,selected:string,change:(id:string)=>void,
    categories:Category[],definitions:Pick<Definition,'key'|'displayName'|'primaryCategoryId'|'secondaryCategoryIds'>[],selectedTags?:string[],changeTag?:(id:string)=>void,
    artwork?:{key:string,native?:string,artwork:string|null}[],showArtwork?:boolean,showKeys?:boolean,showEligibleList?:boolean,eligibleKeys?:ReadonlySet<string>,includeDescendants?:boolean,startVisual?:boolean
  }=$props()
  const question=$derived(kind==='question'||kind==='selection')
  const eligible=$derived(eligibleKeys??new Set(definitions.map(d=>d.key)))
  const available=$derived(collection?new Set(categories.map(c=>c.id)):compatibleCategories(categories,definitions,eligible,kind==='tag'||includeDescendants))
  const selectedAvailable=$derived(!selected||(kind==='tag'?eligible.has(selected):available.has(selected)))
  const art=$derived(new Map(artwork.map(a=>[a.key,a])))
  const selectsCategory=$derived(kind==='category'||kind==='question')
  const showsTags=$derived(kind!=='category')
  let open=$state(false)
  let expanded=$state<string[]>([])
  let visual=$state(untrack(()=>kind==='selection'||startVisual))
  let query=$state('')
  let path=$state<string[]>([])
  const currentId=$derived(path.at(-1))
  function locations(d:typeof definitions[number]) {
    return [d.primaryCategoryId,...d.secondaryCategoryIds].map(id=>id==='uncategorized'?'Uncategorized':primaryPath(categories,id).map(c=>c.label).join(' / ')).join(' · ')
  }
  function tagCaption(d:typeof definitions[number]) {
    const path=locations(d)
    return showKeys||definitions.some(other=>other.key!==d.key&&other.displayName===d.displayName&&locations(other)===path)?d.key:path
  }
  const matching=$derived(definitions.filter(d=>[d.displayName,d.key,locations(d)].join(' ').toLowerCase().includes(query.trim().toLowerCase())))
  const counts=$derived.by(()=>{
    const result=new Map<string,Set<string>>()
    const byId=new Map(categories.map(c=>[c.id,c]))
    for(const d of definitions) if(eligible.has(d.key)) {
      const visited=new Set([d.primaryCategoryId,...d.secondaryCategoryIds])
      for(const id of visited) {
        if(!result.has(id)) result.set(id,new Set())
        result.get(id)!.add(d.key)
        const row=byId.get(id)
        if(row?.primary) visited.add(row.primary)
        for(const parent of row?.secondary??[]) visited.add(parent)
      }
    }
    return result
  })
  let trigger=$state<HTMLButtonElement>()
  const label=$derived(selectsCategory?'Category':'Tag')
  const selectedLabel=$derived(selectsCategory?categories.find(c=>c.id===selected)?.label:
    definitions.find(d=>d.key===selected)?.displayName)
  const selectedTrail=$derived.by(()=>{
    if(!selectedLabel)return undefined
    let id=selectsCategory?selected:definitions.find(d=>d.key===selected)?.primaryCategoryId
    if(id==='uncategorized') return 'Uncategorized / '+selectedLabel
    const path=primaryPath(categories,id??'').map(c=>c.label)
    if(kind==='tag') path.push(selectedLabel)
    return path.join(' / ')||selectedLabel
  })
  const roots=$derived(categoryChildren(categories).filter(c=>kind!=='selection'||available.has(c.id)))
  const uncategorized=$derived(definitions.filter(d=>d.primaryCategoryId==='uncategorized').sort((a,b)=>a.displayName.localeCompare(b.displayName)||a.key.localeCompare(b.key)))
  function children(id:string){return categoryChildren(categories,id).filter(c=>kind!=='selection'||available.has(c.id))}
  function tags(id:string){return definitions.filter(d=>[d.primaryCategoryId,...d.secondaryCategoryIds].includes(id))
    .sort((a,b)=>a.displayName.localeCompare(b.displayName)||a.key.localeCompare(b.key))}
  function browse(next:string[]){
    path=next
    for(let i=1;i<=next.length;i++) {
      const key=JSON.stringify(next.slice(0,i))
      if(!expanded.includes(key)) expanded=[...expanded,key]
    }
  }
  $effect(()=>{
    if(collection&&activePath.length) untrack(()=>browse(activePath))
  })
  function toggle(key:string){expanded=expanded.includes(key)?expanded.filter(p=>p!==key):[...expanded,key]}
  function toggleFolder(next:string[]){
    const key=JSON.stringify(next)
    if(expanded.includes(key)) toggle(key)
    else browse(next)
  }
  async function pick(id:string){
    change(id)
    if(question||collection)return
    open=false
    await tick()
    trigger?.focus()
  }
  function pickTag(id:string){
    if(question) changeTag?.(id)
    else void pick(id)
  }
  function show(){
    open=!open
    if(!open||!selected)return
    // Open the primary path of an existing selection. Other parent paths
    // remain browsable and refer to the same canonical record.
    let id=selectsCategory?selected:definitions.find(d=>d.key===selected)?.primaryCategoryId
    if(id==='uncategorized'){expanded=['uncategorized'];path=['uncategorized'];return}
    const initialPath:string[]=[]
    while(id) {
      const row=categories.find(c=>c.id===id)
      if(!row||initialPath.includes(id))break
      initialPath.unshift(id);id=row.primary??undefined
    }
    expanded=initialPath.map((_,i)=>JSON.stringify(initialPath.slice(0,i+1)))
    browse(initialPath)
  }
</script>

{#snippet tagRows(rows:typeof definitions)}
  {#each rows as d (d.key)}
    {@const active=question?selectedTags.includes(d.key):selected===d.key}
    {@const allowed=eligible.has(d.key)}
    {@const a=art.get(d.key)}
    <li><button class="select tag" disabled={!allowed} title={!allowed?'Tag is incompatible with the selected context':undefined} aria-pressed={active} aria-label={'Select tag '+d.displayName+' '+d.key} onclick={()=>pickTag(d.key)}>
      {#if showArtwork}<span class="thumbnail smx-media-well smx-media-well--square"><Picture src={a?.native??image(a?.artwork)} fallback={{kind:'tag',id:d.key}}/></span>
      {:else}<span aria-hidden="true">#</span>{/if}
      <strong>{d.displayName}</strong><small class:search-result={!!query.trim()} title={locations(d)+' · '+d.key}>{allowed?tagCaption(d):'Incompatible'}{query.trim()&&showKeys?' · '+locations(d):''}</small><span class="mark" aria-hidden="true">{active?'✓':'+'}</span>
    </button></li>
  {:else}<li class="empty">{question?'No compatible tags here':'No tags here'}</li>{/each}
{/snippet}
{#snippet folder(row:Category,path:string[])}
  {@const key=JSON.stringify(path)}
  {@const showing=expanded.includes(key)}
  {@const allowed=available.has(row.id)}
  <li>
    <div class="folder-row">
      {#if row.kind==='branch'||showsTags}
        <button class="expand smx-icon-button smx-icon-button--compact" aria-label={(showing?'Collapse ':'Expand ')+row.label} aria-expanded={showing} onclick={()=>toggleFolder(path)}>{showing?'▾':'▸'}</button>
      {:else}<span class="space"></span>{/if}
      {#if selectsCategory}
        <button class="select" disabled={!allowed} title={!allowed?'No compatible tags for this context':undefined} aria-pressed={selected===row.id} aria-label={'Select category '+row.label} onclick={()=>{browse(path);if(collection) changePath?.(path);void pick(row.id)}}>
          {#if showArtwork}<span class="thumbnail smx-media-well smx-media-well--square"><Picture src={image(row.artwork)} fallback={{kind:'tag',id:'category/'+row.id}}/></span>
          {:else}<span class="folder-icon" aria-hidden="true"></span>{/if}
          <strong>{row.label}</strong><small>{allowed?(row.kind==='branch'?'Branch':'Leaf')+' · '+(counts.get(row.id)?.size??0)+' tags':'No compatible tags'}</small><span class="mark" aria-hidden="true">{selected===row.id?'✓':collection?'›':'+'}</span>
        </button>
      {:else}
        <button class="select" disabled={!allowed} title={!allowed?'No compatible tags for this context':undefined} aria-expanded={showing} aria-label={row.label+' '+(allowed?(row.kind==='branch'?'Branch':'Leaf'):'No compatible tags')} onclick={()=>toggleFolder(path)}>
          {#if showArtwork}<span class="thumbnail smx-media-well smx-media-well--square"><Picture src={image(row.artwork)} fallback={{kind:'tag',id:'category/'+row.id}}/></span>
          {:else}<span class="folder-icon" aria-hidden="true"></span>{/if}
          <strong>{row.label}</strong><small>{allowed?(row.kind==='branch'?'Branch':'Leaf')+' · '+(counts.get(row.id)?.size??0)+' tags':'No compatible tags'}</small>
        </button>
      {/if}
    </div>
    {#if showing}
      <ul>
        {#if row.kind==='branch'}
          {#each children(row.id) as child (child.id)}{@render folder(child,[...path,child.id])}{:else}<li class="empty">No subcategories</li>{/each}
        {:else if showsTags}{@render tagRows(tags(row.id))}{/if}
      </ul>
    {/if}
  </li>
{/snippet}

<div class="reference">
  {#if !question&&!collection}
  <span class="label">{label}</span>
  <button class="trigger" bind:this={trigger} aria-label={'Choose '+label.toLowerCase()} aria-expanded={open} onclick={show}>
    <span>{selectedTrail??(selected?'Missing reference · '+selected:'Choose '+label.toLowerCase()+'…')}</span><span aria-hidden="true">{open?'▴':'▾'}</span>
  </button>
    {#if !selectedAvailable}<small class="unavailable">Selected reference has no compatible tags for this context. Choose another or change the evaluation context.</small>{/if}
  {/if}
  {#if open||question||collection}
    <div class="tree" class:question aria-label={question?'Category and tag explorer':label+' explorer'}>
      {#if !collection}
        <div class="tools"><input type="search" aria-label="Find tags or categories" placeholder="Find tags or categories…" bind:value={query}/>
          <button aria-pressed={visual} onclick={()=>visual=true}>Visual</button><button aria-pressed={!visual} onclick={()=>visual=false}>Tree</button></div>
      {/if}
      {#if query.trim()&&!collection}
        <ul class="roots">
          {#each categories.filter(c=>(kind!=='selection'||available.has(c.id))&&c.label.toLowerCase().includes(query.trim().toLowerCase())) as row (row.id)}
            <li><button class="select" onclick={()=>{browse(primaryPath(categories,row.id).map(c=>c.id));query='';visual=true}}>{primaryPath(categories,row.id).map(c=>c.label).join(' / ')}</button></li>
          {/each}
          {#if showsTags}{@render tagRows(matching)}{/if}
        </ul>
      {:else if visual&&!collection}
        <nav class="trail" aria-label="Taxonomy path"><button onclick={()=>browse([])}>All categories</button>
          {#each path as id,i}<span>/</span><button onclick={()=>browse(path.slice(0,i+1))}>{categories.find(c=>c.id===id)?.label??id}</button>{/each}
        </nav>
        {#if question&&currentId&&currentId!=='uncategorized'}
          <button class="source" disabled={!available.has(currentId)} aria-pressed={selected===currentId}
            aria-label={'Select category '+(categories.find(c=>c.id===currentId)?.label??currentId)}
            onclick={()=>pick(currentId)}>Use this category as a source</button>
        {/if}
        <MediaGrid size={110}>
          {#each currentId==='uncategorized'?[]:children(currentId??'') as row (row.id)}
            <div class="tile"><button class="tile-open" aria-label={'Open category '+row.label} onclick={()=>browse([...path,row.id])}>{#if showArtwork}<Picture src={image(row.artwork)} fallback={{kind:'tag',id:'category/'+row.id}}/>{/if}<strong>{row.label}</strong><small>{counts.get(row.id)?.size??0} tags</small></button>
              {#if selectsCategory}<button disabled={!available.has(row.id)} aria-label={'Select category '+row.label} aria-pressed={selected===row.id} onclick={()=>{browse([...path,row.id]);void pick(row.id)}}>Select category</button>{/if}</div>
          {/each}
          {#if !currentId&&showsTags&&(kind!=='selection'||uncategorized.length>0)}<button class="tile-open" onclick={()=>browse(['uncategorized'])}>Uncategorized</button>{/if}
          {#if currentId&&showsTags}
            {#each currentId==='uncategorized'?uncategorized:tags(currentId) as d (d.key)}
              {@const a=art.get(d.key)}
              <button class="tile-open" disabled={!eligible.has(d.key)} aria-label={'Select tag '+d.displayName+' '+d.key} aria-pressed={question?selectedTags.includes(d.key):selected===d.key} onclick={()=>pickTag(d.key)}>{#if showArtwork}<Picture src={a?.native??image(a?.artwork)} fallback={{kind:'tag',id:d.key}}/>{/if}<strong>{d.displayName}{#if question?selectedTags.includes(d.key):selected===d.key}<span class="mark" aria-hidden="true"> ✓</span>{/if}</strong><small title={d.key}>{tagCaption(d)}</small></button>
            {/each}
          {/if}
        </MediaGrid>
        {#if kind==='selection'&&!currentId&&showEligibleList}
          <details open><summary>Eligible tags ({definitions.length})</summary><MediaGrid size={104}>
            {#each definitions as d (d.key)}{@const a=art.get(d.key)}<button class="tile-open" aria-label={'Select tag '+d.displayName+' '+d.key} aria-pressed={selectedTags.includes(d.key)} onclick={()=>pickTag(d.key)}><Picture src={a?.native??image(a?.artwork)} fallback={{kind:'tag',id:d.key}}/><strong>{d.displayName}</strong><small title={d.key}>{tagCaption(d)}</small></button>{/each}
          </MediaGrid></details>
        {/if}
      {:else}
      <ul class="roots">
        {#each roots as row (row.id)}{@render folder(row,[row.id])}{:else}<li class="empty">No categories configured</li>{/each}
        {#if showsTags&&(kind!=='selection'||uncategorized.length>0)}
          <li><div class="folder-row"><button class="expand smx-icon-button smx-icon-button--compact" aria-label="Expand uncategorized" aria-expanded={expanded.includes('uncategorized')} onclick={()=>{toggle('uncategorized');path=['uncategorized']}}>{expanded.includes('uncategorized')?'▾':'▸'}</button>
            <button class="select" disabled={!available.has('uncategorized')} onclick={()=>{toggle('uncategorized');path=['uncategorized']}}>
              {#if showArtwork}<span class="thumbnail smx-media-well smx-media-well--square"><Picture fallback={{kind:'tag',id:'category/uncategorized'}}/></span>
              {:else}<span class="folder-icon" aria-hidden="true"></span>{/if}
              <strong>Uncategorized</strong>{#if !available.has('uncategorized')}<small>No compatible tags</small>{/if}
            </button></div>
            {#if expanded.includes('uncategorized')}<ul>{@render tagRows(uncategorized)}</ul>{/if}</li>
        {/if}
      </ul>
      {/if}
    </div>
  {/if}
</div>
<style>
  .tools,.trail{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}
  .tools input{flex:1;min-width:100px}
  .tile{min-width:0;display:grid;gap:4px}
  .source{justify-self:start;margin-bottom:8px}
  .tile-open{display:grid;gap:4px;text-align:left;min-width:0;overflow-wrap:anywhere;white-space:normal;padding:4px}
  .tile-open small{font-size:11px}
  .reference{display:grid;gap:4px;grid-column:1/-1;min-width:0}
  .label,small,.empty{color:var(--sub)}
  .trigger{display:flex;justify-content:space-between;align-items:center;text-align:left;gap:8px;overflow-wrap:anywhere}.trigger span:first-child{min-width:0}
  .tree.question{max-height:420px}
  .thumbnail{width:32px;flex:none;display:block}
  .mark{flex:none;color:var(--accent);font-weight:600;min-width:16px;text-align:center}
  .tree{border:1px solid var(--line);background:var(--bg);max-height:340px;overflow:auto;padding:6px;min-width:0}
  ul{list-style:none;padding-left:14px;margin:0;border-left:1px solid var(--line)}
  ul.roots{border:0;padding:0}
  li{margin:2px 0;min-width:0}
  .folder-row{display:flex;align-items:center;gap:4px;min-width:0}
  .expand,.space{width:var(--control);flex:none}.expand{border-color:transparent;padding:0}
  .select{flex:1;display:flex;align-items:center;gap:8px;width:100%;text-align:left;min-width:0;border-color:transparent;overflow-wrap:anywhere}
  .select strong{font-weight:500;min-width:0}
  .select small{margin-left:auto;font-size:11px}
  .tag{padding-left:12px}
  .select small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:45%}
  .select small.search-result{white-space:normal;overflow-wrap:anywhere;max-width:50%}
  .select:disabled{opacity:.55;color:var(--sub);cursor:not-allowed}
  .unavailable{color:var(--warning)}
  .folder-icon{width:15px;height:11px;flex:none;border:1px solid var(--sub);position:relative;background:var(--raised)}
  .folder-icon::before{content:'';position:absolute;left:-1px;top:-4px;width:7px;height:3px;border:1px solid var(--sub);background:var(--raised)}
  .empty{padding:4px 8px}
  @media(max-width:500px){ul{padding-left:8px}.select{flex-wrap:wrap;gap:4px}.select small{margin-left:0}}
</style>
