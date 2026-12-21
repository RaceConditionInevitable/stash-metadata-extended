<script lang="ts">
  import {tick} from 'svelte'
  import type {Category} from '../../core/taxonomy'
  import {links,compatibleCategories} from '../../core/taxonomy'
  import type {Definition} from '../../core/model'
  import Picture from '../taxonomy/Picture.svelte'
  import {image} from '../taxonomy/catalog'

  let {kind,selected,change,categories,definitions,selectedTags=[],changeTag,artwork=[],showArtwork=true,eligibleKeys,includeDescendants=true}:{
    kind:'category'|'tag'|'question',selected:string,change:(id:string)=>void,
    categories:Category[],definitions:Definition[],selectedTags?:string[],changeTag?:(id:string)=>void,
    artwork?:{key:string,native?:string,artwork:string|null}[],showArtwork?:boolean,eligibleKeys?:ReadonlySet<string>,includeDescendants?:boolean
  }=$props()
  const question=$derived(kind==='question')
  const eligible=$derived(eligibleKeys??new Set(definitions.map(d=>d.key)))
  const available=$derived(compatibleCategories(categories,definitions,eligible,kind==='tag'||includeDescendants))
  const selectedAvailable=$derived(!selected||(kind==='tag'?eligible.has(selected):available.has(selected)))
  const art=$derived(new Map(artwork.map(a=>[a.key,a])))
  const selectsCategory=$derived(kind!=='tag')
  const showsTags=$derived(kind!=='category')
  let open=$state(false)
  let expanded=$state<string[]>([])
  let trigger=$state<HTMLButtonElement>()
  const label=$derived(selectsCategory?'Category':'Tag')
  const selectedLabel=$derived(selectsCategory?categories.find(c=>c.id===selected)?.label:
    definitions.find(d=>d.key===selected)?.displayName)
  const selectedTrail=$derived.by(()=>{
    if(!selectedLabel)return undefined
    let id=selectsCategory?selected:definitions.find(d=>d.key===selected)?.primaryCategoryId
    if(id==='uncategorized') return 'Uncategorized / '+selectedLabel
    const path:string[]=[]
    const seen=new Set<string>()
    while(id&&!seen.has(id)) {
      seen.add(id)
      const row=categories.find(c=>c.id===id)
      if(!row) break
      path.unshift(row.label);id=row.primary??undefined
    }
    if(kind==='tag') path.push(selectedLabel)
    return path.join(' / ')||selectedLabel
  })
  const roots=$derived(categories.filter(c=>!c.primary).sort(order))
  const uncategorized=$derived(definitions.filter(d=>d.primaryCategoryId==='uncategorized').sort((a,b)=>a.displayName.localeCompare(b.displayName)||a.key.localeCompare(b.key)))
  function order(a:Category,b:Category){return a.order-b.order||a.label.localeCompare(b.label)||a.id.localeCompare(b.id)}
  function children(id:string){return categories.filter(c=>links(c).includes(id)).sort(order)}
  function tags(id:string){return definitions.filter(d=>[d.primaryCategoryId,...d.secondaryCategoryIds].includes(id))
    .sort((a,b)=>a.displayName.localeCompare(b.displayName)||a.key.localeCompare(b.key))}
  function toggle(path:string){expanded=expanded.includes(path)?expanded.filter(p=>p!==path):[...expanded,path]}
  async function pick(id:string){
    change(id)
    if(question)return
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
    if(id==='uncategorized'){expanded=['uncategorized'];return}
    const path:string[]=[]
    while(id) {
      const row=categories.find(c=>c.id===id)
      if(!row||path.includes(id))break
      path.unshift(id);id=row.primary??undefined
    }
    expanded=path.map((_,i)=>JSON.stringify(path.slice(0,i+1)))
  }
</script>

{#snippet tagRows(rows:Definition[])}
  {#each rows as d (d.key)}
    {@const active=question?selectedTags.includes(d.key):selected===d.key}
    {@const allowed=eligible.has(d.key)}
    {@const a=art.get(d.key)}
    <li><button class="select tag" disabled={!allowed} title={!allowed?'Tag is incompatible with the selected context':undefined} aria-pressed={active} aria-label={'Select tag '+d.displayName+' '+d.key} onclick={()=>pickTag(d.key)}>
      {#if showArtwork}<span class="thumbnail"><Picture src={a?.native??image(a?.artwork)} fallback={{kind:'tag',id:d.key}}/></span>
      {:else}<span aria-hidden="true">#</span>{/if}
      <strong>{d.displayName}</strong><small>{allowed?d.key:'Incompatible · '+d.key}</small><span class="mark" aria-hidden="true">{active?'✓':'+'}</span>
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
        <button class="expand" aria-label={(showing?'Collapse ':'Expand ')+row.label} aria-expanded={showing} onclick={()=>toggle(key)}>{showing?'▾':'▸'}</button>
      {:else}<span class="space"></span>{/if}
      {#if selectsCategory}
        <button class="select" disabled={!allowed} title={!allowed?'No compatible tags for this context':undefined} aria-pressed={selected===row.id} aria-label={'Select category '+row.label} onclick={()=>pick(row.id)}>
          {#if showArtwork}<span class="thumbnail"><Picture src={image(row.artwork)} fallback={{kind:'tag',id:'category/'+row.id}}/></span>
          {:else}<span class="folder-icon" aria-hidden="true"></span>{/if}
          <strong>{row.label}</strong><small>{allowed?(row.kind==='branch'?'Branch':'Leaf'):'No compatible tags'}</small><span class="mark" aria-hidden="true">{selected===row.id?'✓':'+'}</span>
        </button>
      {:else}
        <button class="select" disabled={!allowed} title={!allowed?'No compatible tags for this context':undefined} aria-expanded={showing} onclick={()=>toggle(key)}>
          {#if showArtwork}<span class="thumbnail"><Picture src={image(row.artwork)} fallback={{kind:'tag',id:'category/'+row.id}}/></span>
          {:else}<span class="folder-icon" aria-hidden="true"></span>{/if}
          <strong>{row.label}</strong><small>{allowed?(row.kind==='branch'?'Branch':'Leaf'):'No compatible tags'}</small>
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
  {#if !question}
  <span class="label">{label}</span>
  <button class="trigger" bind:this={trigger} aria-label={'Choose '+label.toLowerCase()} aria-expanded={open} onclick={show}>
    <span>{selectedTrail??(selected?'Missing reference · '+selected:'Choose '+label.toLowerCase()+'…')}</span><span aria-hidden="true">{open?'▴':'▾'}</span>
  </button>
    {#if !selectedAvailable}<small class="unavailable">Selected reference has no compatible tags for this context. Choose another or change the evaluation context.</small>{/if}
  {/if}
  {#if open||question}
    <div class="tree" class:question aria-label={question?'Category and tag explorer':label+' explorer'}>
      <ul class="roots">
        {#each roots as row (row.id)}{@render folder(row,[row.id])}{:else}<li class="empty">No categories configured</li>{/each}
        {#if showsTags}
          <li><div class="folder-row"><button class="expand" aria-label="Expand uncategorized" aria-expanded={expanded.includes('uncategorized')} onclick={()=>toggle('uncategorized')}>{expanded.includes('uncategorized')?'▾':'▸'}</button>
            <button class="select" disabled={!available.has('uncategorized')} onclick={()=>toggle('uncategorized')}>
              {#if showArtwork}<span class="thumbnail"><Picture fallback={{kind:'tag',id:'category/uncategorized'}}/></span>
              {:else}<span class="folder-icon" aria-hidden="true"></span>{/if}
              <strong>Uncategorized</strong>{#if !available.has('uncategorized')}<small>No compatible tags</small>{/if}
            </button></div>
            {#if expanded.includes('uncategorized')}<ul>{@render tagRows(uncategorized)}</ul>{/if}</li>
        {/if}
      </ul>
    </div>
  {/if}
</div>
<style>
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
  .select:disabled{opacity:.55;color:var(--sub);cursor:not-allowed}
  .unavailable{color:var(--warning)}
  .folder-icon{width:15px;height:11px;flex:none;border:1px solid var(--sub);position:relative;background:var(--raised)}
  .folder-icon::before{content:'';position:absolute;left:-1px;top:-4px;width:7px;height:3px;border:1px solid var(--sub);background:var(--raised)}
  .empty{padding:4px 8px}
  @media(max-width:500px){ul{padding-left:8px}.select{flex-wrap:wrap;gap:4px}.select small{margin-left:0}}
</style>
