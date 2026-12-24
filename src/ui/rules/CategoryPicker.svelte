<script lang="ts">
  import {compatibleCategories,type Category} from '../../core/taxonomy'
  import {isGuidedSignature} from '../../core/questionnaire'
  import type {Definition} from '../../core/model'
  import type {Scope} from '../../core/rules/config'
  import Picture from '../taxonomy/Picture.svelte'
  import {image} from '../taxonomy/catalog'
  import ReferenceTree from '../shared/ReferenceTree.svelte'
  import {primaryPath} from '../shared/taxonomyNavigation'

  let {categories,definitions,artwork,scope,category='',tags=[],descendants=$bindable(false),readonly=false,onchange}:{
    categories:Category[],definitions:Definition[],artwork:{key:string,native?:string,artwork:string|null}[],
    scope:Scope,category?:string,tags?:string[],descendants?:boolean,readonly?:boolean,
    onchange:(category:string,tags:string[])=>void
  }=$props()
  const eligible=$derived(new Set(definitions.filter(d=>d.signatures.some(s=>isGuidedSignature(s)&&s.slots[0].allowedTypes.includes(scope))).map(d=>d.key)))
  const available=$derived(compatibleCategories(categories,definitions,eligible))
  const selectedCategory=$derived(categories.find(c=>c.id===category))
  const art=$derived(new Map(artwork.map(a=>[a.key,a])))
  let open=$state(false)
  function tagLabel(key:string) {
    const name=definitions.find(d=>d.key===key)?.displayName??key
    return definitions.filter(d=>d.displayName===name).length>1?name+' · '+key:name
  }
  function chooseCategory(id:string) {
    const next=category===id?'':id
    descendants=categories.find(c=>c.id===next)?.kind==='branch'
    onchange(next,tags)
  }
  function toggle(key:string) {
    onchange(category,tags.includes(key)?tags.filter(k=>k!==key):[...tags,key])
  }
</script>

<section aria-label="Choose question tags">
  <div class="selection">
    {#if selectedCategory}
      <div class="selected-category"><Picture src={image(selectedCategory.artwork)} fallback={{kind:'tag',id:'category/'+selectedCategory.id}}/>
        <span>{primaryPath(categories,selectedCategory.id).map(c=>c.label).join(' / ')}{descendants?' and descendants':''}</span>
        {#if !readonly}<button onclick={()=>chooseCategory(selectedCategory.id)}>Remove category</button>{/if}
      </div>
    {/if}
    {#each tags as key}
      {@const a=art.get(key)}
      {#snippet sourceTag()}<Picture src={a?.native??image(a?.artwork)} fallback={{kind:'tag',id:key}}/>
        <span>{tagLabel(key)}{!eligible.has(key)?' · Incompatible':''}</span>{/snippet}
      {#if readonly}<span class="selected-tag">{@render sourceTag()}</span>
      {:else}<button class="selected-tag" aria-label={'Remove '+tagLabel(key)} onclick={()=>toggle(key)}>{@render sourceTag()} ×</button>{/if}
    {/each}
    {#if !category&&!tags.length}<p>No category or tags selected yet.</p>{/if}
  </div>
  {#if !readonly}<button aria-expanded={open} onclick={()=>open=!open}>Browse answer sources</button>{/if}
  {#if category&&!available.has(category)}<p>No compatible tags in the selected category.</p>{/if}
  {#if open && !readonly}
    <p>Choose one dynamic category source and any individual compatible tags.</p>
    <ReferenceTree kind="question" startVisual selected={category} change={chooseCategory} categories={categories}
      {definitions} eligibleKeys={eligible} selectedTags={tags} changeTag={toggle} {artwork}/>
  {/if}
</section>
<style>
  section{margin:12px 0;min-width:0}
  p{color:var(--sub)}
  .selection{margin:0 0 8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  .selection>p{width:100%;margin:0}
  .selected-category,.selected-tag{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:8px;text-align:left;max-width:100%}
  .selected-category{width:100%;background:var(--panel);padding:4px}
</style>
