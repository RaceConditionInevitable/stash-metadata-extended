<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { detailId } from '../../plugin/routes'
  import Theme from '../shared/Theme.svelte'
  import Card from '../shared/Card.svelte'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Field from '../shared/Field.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import TagSelector from '../shared/TagSelector.svelte'
  import Notice from '../shared/Notice.svelte'
  import Review from '../shared/Review.svelte'
  import Confirm from '../shared/Confirm.svelte'

  let {hash,root}:{hash:string,root:string} = $props()
  let saved = $state({name:'Violet crossing',selected:['sky']})
  let records = $derived([
    {id:'m/01',title:saved.name,meta:'Scene · 03:42',variant:'media'},
    {id:'m/02',title:'Golden hour',meta:'Scene · 02:56',variant:'media'},
    {id:'e/01',title:'Rin',meta:'Character · 3 appearances',variant:'entity'},
    {id:'e/02',title:'Afterglow',meta:'Song · 2 recordings',variant:'entity'}
  ] as const)
  const options = [{id:'sky',label:'Sky'},{id:'train',label:'Train'},{id:'rain',label:'Rain',disabled:true}]
  const tags = (ids:string[]) => options.filter(o=>ids.includes(o.id)).map(o=>o.label).join(', ') || 'None'
  let mode = $state<'light'|'dark'>('dark')
  let narrow = $state(false)
  let query = $state('')
  let filter = $state('all')
  let reverse = $state(false)
  let page = $state(1)
  let results = $derived(records.filter(r=>(filter==='all'||filter===r.variant) &&
    r.title.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>
      (reverse?-1:1)*a.title.localeCompare(b.title)))
  let id = $derived(detailId(hash,root))
  let record = $derived(records.find(r=>r.id===id))
  let list = $state<HTMLElement>()
  let detail = $state<HTMLHeadingElement>()
  let last: {href:string,y:number}|undefined
  $effect(()=>{
    const route = id
    untrack(async ()=>{
      await tick()
      if (route!==id) return
      if (route!==undefined) detail?.focus()
      else if (last) {
        const card = Array.from(list!.querySelectorAll('a')).find(a=>a.hash===last?.href)
        card?.focus({preventScroll:true})
        window.scrollTo(0,last.y)
      } else list?.focus({preventScroll:true})
    })
  })

  let name = $state('Violet crossing')
  let selected = $state(['sky'])
  let changes = $derived([
    {label:'Scene title',before:saved.name,after:name.trim()},
    {label:'Native tags',before:tags(saved.selected),after:tags(selected)}
  ].filter(change=>change.before!==change.after))
  let attempted = $state(false)
  let error = $derived(attempted && !name.trim() ? 'Enter a scene title.' : '')
  let input = $state<HTMLInputElement>()
  let dialog = $state<Confirm>()
  let success = $state(false)
  let failed = $state(true)
  async function review(event:SubmitEvent) {
    event.preventDefault()
    attempted=true
    await tick()
    if (error) input?.focus()
    else if (changes.length) dialog?.show()
  }
  function reset() {
    name=saved.name
    selected=[...saved.selected]
    attempted=false
    success=false
  }
  function save() {
    saved={name:name.trim(),selected:[...selected]}
    reset()
    success=true
    input?.focus()
  }
</script>

{#snippet landscape(warm:boolean)}
  <svg viewBox="0 0 320 180" aria-hidden="true">
    <defs>
      <linearGradient id={warm?'sunset':'dusk'} x2="0" y2="1">
        <stop stop-color={warm?'#b74458':'#383577'}/>
        <stop offset=".7" stop-color={warm?'#ffbf6a':'#d091de'}/>
        <stop offset="1" stop-color="#fce4be"/>
      </linearGradient>
    </defs>
    <path fill={warm?'url(#sunset)':'url(#dusk)'} d="M0 0h320v180H0z"/>
    <circle cx={warm?90:222} cy="78" r="37" fill="#fff1bc"/>
    <path fill="#433466" opacity=".8" d="M0 90l49 15 53-33 42 21 24-8 39 28 40-19 73 12v74H0z"/>
    <path fill="#202344" d="M0 119l61-13 48 20 85-6 69-22 57 13v69H0z"/>
    <path stroke="#121830" stroke-width="5" d="M0 152l320-17M44 56v124M280 38v142"/>
    <path fill="none" stroke="#151933" stroke-width="2" d="M0 52q125 67 320-17M0 65q125 62 320-20"/>
    <path fill="#11172e" d="M0 154l320-17v43H0z"/>
    {#each [0,1,2,3,4,5,6,7] as n}
      <rect x={87+n*18} y={131-n} width="12" height="7" fill="#ffdf93"/>
    {/each}
  </svg>
{/snippet}

<Theme {mode}>
  <div class="gallery" class:narrow>
    <div class="row">
      <label>Theme <select bind:value={mode}><option value="dark">Dark</option><option value="light">Light</option></select></label>
      <button aria-pressed={narrow} onclick={()=>narrow=!narrow}>Narrow preview</button>
    </div>
    <div class="swatches">
      {#each ['bg','panel','ink','sub','accent','active','danger'] as token}
        <span><i style:background={'var(--'+token+')'}></i>{token}</span>
      {/each}
    </div>
    {#if id!==undefined}
      <Breadcrumbs ancestors={[{label:'Collection',href:root}]} current={record?.title ?? 'Missing record'} />
      <section>
        <h2 tabindex="-1" bind:this={detail}>{record?.title ?? 'Missing record'}</h2>
        {#if record}
          {#if record.variant==='media'}{@render landscape(record.id==='m/02')}{/if}
          <p>{record.meta}</p>
          {#if record.id==='m/01'}
            <div class="row">{#each options.filter(o=>saved.selected.includes(o.id)) as option}<TagChip label={option.label}/>{/each}</div>
          {/if}
        {:else}
          <Notice kind="missing" message="This example is unavailable."/>
        {/if}
        <a href={root}>Back to collection</a>
      </section>
    {:else}
      <section bind:this={list} tabindex="-1" aria-label="Collection">
        <h2>Collection</h2>
        <div class="row">
          <input type="search" aria-label="Search collection" placeholder="Search collection" bind:value={query} oninput={()=>page=1}/>
          <select aria-label="Card type" bind:value={filter} onchange={()=>page=1}>
            <option value="all">All types</option><option value="media">Media</option><option value="entity">Entities</option>
          </select>
          <button onclick={()=>{reverse=!reverse;page=1}} aria-label="Reverse sort" aria-pressed={reverse}>{reverse?'Z–A':'A–Z'}</button>
        </div>
        <div class="grid">
          {#each results.slice((page-1)*3,page*3) as item (item.id)}
            {@const href=root+'/'+encodeURIComponent(item.id)}
            <Card {...item} {href} open={()=>last={href,y:window.scrollY}}
              art={item.variant==='media' ? (item.id==='m/02'?gold:violet) : undefined}/>
          {:else}
            <Notice kind="empty" message="No matching examples."/>
          {/each}
        </div>
        <div class="row">
          <button disabled={page===1} onclick={()=>page--}>Previous</button>
          <span>Page {page} of {Math.max(1,Math.ceil(results.length/3))}</span>
          <button disabled={page*3>=results.length} onclick={()=>page++}>Next</button>
        </div>
      </section>
      <section>
        <h2>Stage changes</h2>
        <form novalidate onsubmit={review}>
          <div>
            <Field label="Scene title" bind:value={name} bind:input required {error} hint="Changes reset on reload."/>
          </div>
          <TagSelector label="Tags" {options} bind:selected />
          {#if changes.length}
            <Notice kind="unsaved" message="Unsaved changes"/>
          {:else if success}
            <Notice kind="success" message="Example saved." dismiss={()=>success=false}/>
          {/if}
          <div class="row">
            <button type="submit" data-primary disabled={!changes.length}>Review changes</button>
            <button type="button" onclick={reset}>Discard</button>
          </div>
        </form>
        <Confirm bind:this={dialog} title="Review one scene" confirm={save} action="Save example">
          <Review {changes}/>
        </Confirm>
      </section>
      <section>
        <h2>Conflict review</h2>
        <Review changes={[{label:'Native tags',before:'Sky, Train',after:'Train',conflict:true}]}/>
        <Notice kind="conflict" message="Sky was removed externally. Review ownership before saving."/>
        <button disabled>Save changes</button>
      </section>
      <section>
        <h2>Feedback</h2>
        {#if failed}
          <Notice kind="error" message="Preview could not load." retry={()=>failed=false}/>
        {:else}
          <Notice kind="success" message="Preview loaded."/>
        {/if}
        <Notice kind="loading" message="Loading examples…"/>
        <Notice kind="empty" message="No items selected."/>
        <Notice kind="permission" message="You need permission to edit."/>
        <Notice kind="partial" message="Only 2 of 4 results are available."/>
      </section>
    {/if}
  </div>
</Theme>

{#snippet gold()}{@render landscape(true)}{/snippet}
{#snippet violet()}{@render landscape(false)}{/snippet}

<style>
  .gallery,section,form { display:grid; gap:var(--gap); grid-template-columns:minmax(0,1fr) }
  .gallery { padding:clamp(.65rem,2vw,1.5rem); max-width:64rem; margin:0 }
  .narrow { max-width:22rem }
  .row,.swatches { display:flex; flex-wrap:wrap; gap:.65rem; align-items:center }
  .swatches { color:var(--sub); font-size:.8rem; gap:1rem }
  i { display:block; height:1.75rem; width:3rem; border-radius:0; border:1px solid var(--edge) }
  section { border-top:1px solid var(--line); padding:12px 0 }
  section>button { justify-self:start }
  h2,p { margin:0 }
  h2 { font-size:1.25rem }
  a { color:var(--accent) }
  svg { display:block; width:100%; max-height:24rem }
  .grid { display:grid; align-items:start; gap:var(--gap); grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr)) }
</style>
