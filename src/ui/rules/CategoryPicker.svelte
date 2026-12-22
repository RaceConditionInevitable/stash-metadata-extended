<script lang="ts">
  import {compatibleCategories,type Category} from '../../core/taxonomy'
  import {isGuidedSignature} from '../../core/questionnaire'
  import type {Definition} from '../../core/model'
  import type {Scope} from '../../core/rules/config'
  import Picture from '../taxonomy/Picture.svelte'
  import {image} from '../taxonomy/catalog'
  import ReferenceTree from '../shared/ReferenceTree.svelte'

  let {categories,definitions,artwork,scope,category=$bindable(''),tags=$bindable([]),descendants=$bindable(false)}:{
    categories:Category[],definitions:Definition[],artwork:{key:string,native?:string,artwork:string|null}[],
    scope:Scope,category?:string,tags?:string[],descendants?:boolean
  }=$props()
  const eligible=$derived(new Set(definitions.filter(d=>d.signatures.some(s=>isGuidedSignature(s)&&s.slots[0].allowedTypes.includes(scope))).map(d=>d.key)))
  const available=$derived(compatibleCategories(categories,definitions,eligible))
  const selectedCategory=$derived(categories.find(c=>c.id===category))
  const art=$derived(new Map(artwork.map(a=>[a.key,a])))
  function tagLabel(key:string) {
    const name=definitions.find(d=>d.key===key)?.displayName??key
    return definitions.filter(d=>d.displayName===name).length>1?name+' · '+key:name
  }
  function chooseCategory(id:string) {
    if(category===id){category='';descendants=false;return}
    category=id
    descendants=categories.find(c=>c.id===id)?.kind==='branch'
  }
  function toggle(key:string) {
    tags=tags.includes(key)?tags.filter(k=>k!==key):[...tags,key]
  }
  $effect(()=>{
    if(tags.some(k=>!eligible.has(k))) tags=tags.filter(k=>eligible.has(k))
    if(category&&!available.has(category)){category='';descendants=false}
  })
</script>

<section aria-label="Choose question tags">
  <h3>Choose from categories</h3>
  <p>Expand folders to browse the hierarchy. Select an entire category or toggle individual compatible tags.</p>
  <ReferenceTree kind="question" selected={category} change={chooseCategory} categories={categories}
    {definitions} eligibleKeys={eligible} selectedTags={tags} changeTag={toggle} {artwork}/>
  <div class="selection">
    <strong>Included in this question</strong>
    {#if selectedCategory}
      <div class="selected-category"><Picture src={image(selectedCategory.artwork)} fallback={{kind:'tag',id:'category/'+selectedCategory.id}}/>
        <span>{selectedCategory.label}{descendants?' and descendants':''}</span>
        <button onclick={()=>{category='';descendants=false}}>Remove category</button>
      </div>
    {/if}
    {#each tags as key}
      {@const a=art.get(key)}
      <button class="selected-tag" aria-label={'Remove '+tagLabel(key)} onclick={()=>toggle(key)}>
        <Picture src={a?.native??image(a?.artwork)} fallback={{kind:'tag',id:key}}/>
        <span>{tagLabel(key)}</span> ×
      </button>
    {/each}
    {#if !category&&!tags.length}<p>No category or tags selected yet.</p>{/if}
  </div>
</section>
<style>
  section{margin:12px 0;min-width:0}
  h3{margin:0 0 4px;font-size:15px}
  p{color:var(--sub)}
  .selection{margin-top:12px;border-top:1px solid var(--line);padding-top:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  .selection>strong,.selection>p{width:100%;margin:0}
  .selected-category,.selected-tag{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:8px;text-align:left;max-width:100%}
  .selected-category{width:100%;background:var(--panel);padding:4px}
</style>
