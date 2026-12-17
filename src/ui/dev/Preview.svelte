<script lang="ts">
  import { tick } from 'svelte'
  import { collections,flow,tags,type Item,type Kind } from './fixtures'
  import Artwork from './Artwork.svelte'
  import Collection from './Collection.svelte'
  import Gallery from './Gallery.svelte'
  import Card from '../shared/Card.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Notice from '../shared/Notice.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Review from '../shared/Review.svelte'

  let {example=$bindable(),hash,root}:{example:string,hash:string,root:string}=$props()
  const labels:Record<Kind,string>={scene:'Scenes',character:'Characters',unknown:'Unknown Characters',
    tag:'All Tags',category:'Categories',song:'Songs'}
  const kinds=Object.keys(labels) as Kind[]
  let seen=$state<string[]>([])
  $effect(()=>{if(!seen.includes(example)) seen.push(example)})
  let scene=$state(collections.scene[0])
  let entry=$state.raw<Item>()
  let origin=$state('Scenes')
  $effect(()=>{if(example!==origin) entry=undefined})
  let last:HTMLElement|null=null
  let scroll=0
  let title=$state<HTMLHeadingElement>()
  async function detail(item:Item) {
    last=document.activeElement instanceof HTMLElement ? document.activeElement : null
    scroll=window.scrollY
    origin=example
    if(item.variant==='scene') {
      scene=item
      example='Scene detail'
    } else entry=item
    await tick()
    title?.focus()
    window.scrollTo(0,0)
  }
  async function back() {
    example=entry?origin:'Scenes'
    entry=undefined
    await tick()
    last?.focus({preventScroll:true})
    window.scrollTo(0,scroll)
  }
  let answers=$state<string[]>([flow[1].id,flow[3].id])
  const initial={name:'Glasses',scope:'Appearance',slot:'Wearer',type:'Appearance',count:'Exactly 1'}
  let baseline=$state({...initial})
  let draft=$state({...initial})
  let changes=$derived((Object.keys(baseline) as (keyof typeof baseline)[]).filter(k=>baseline[k]!==draft[k])
    .map(k=>({label:k,before:baseline[k],after:draft[k]})))
  let confirm=$state<Confirm>()
  let saved=$state(false)
</script>

{#each kinds as kind}
  {#if seen.includes(labels[kind])}
    <div hidden={example!==labels[kind] || !!entry}>
      <Collection {kind} shown={example===labels[kind] && !entry} label={labels[kind]} {detail}/>
    </div>
  {/if}
{/each}
{#if seen.includes('Components')}
  <div hidden={example!=='Components'}>
    <h1 class="heading">Component gallery</h1>
    <Gallery {hash} {root}/>
  </div>
{/if}
{#if entry}
  <section>
    <button class="back" onclick={back}>← {origin}</button>
    <div class="record">
      <Artwork item={entry}/>
      <div>
        <p>{entry.variant==='unknown'?'Unknown character':entry.variant} detail</p>
        <h1 tabindex="-1" bind:this={title}>{entry.title}</h1>
        <p>{entry.meta}</p>
        {#if entry.description}<p>{entry.description}</p>{/if}
        {#if entry.group}<h3>Category path</h3>{entry.group}{/if}
        {#if entry.variant==='category'}
          <h3>Tags</h3>
          <div class="chips">
            {#each tags.filter(tag=>tag.group===entry?.group) as tag (tag.id)}
              <TagChip label={tag.title} icon={tag.icon}/>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </section>
{:else if example==='Scene detail'}
  <section>
    <h1 tabindex="-1" bind:this={title}>Scene detail</h1>
    <button class="back" onclick={back}>← Scenes</button> / {scene.title}
    <div class="detail">
      <div>
        <Artwork item={scene}/>
        <div class="player">▷　00:56 / {scene.duration}　·　Player preview only</div>
        <h2>{scene.title}</h2><p>{scene.meta} · Added 2026-02-01</p>
        <h3>Scene tags</h3>
        <div class="chips">
          {#each [tags[6],tags[12],flow[1],flow[11],flow[12]] as tag}
            <TagChip label={tag.title} icon={tag.icon}/>
          {/each}
        </div>
      </div>
      <div>
        <div class="tabs"><b>Characters</b>　Relationships　 Soundtrack　 Details</div>
        <p>Tab layout preview</p>
        <div class="people">
          {#each [collections.character[0],collections.character[1],collections.unknown[0]] as item}
            <Card {...item}>{#snippet art()}<Artwork {item}/>{/snippet}</Card>
          {/each}
        </div>
        <h3>Appearance metadata</h3>
        <p>Preview area for variants, references and relationships.</p>
      </div>
    </div>
  </section>
{:else if example==='Guided Tagger'}
  <section>
    <h1>Guided Tagger</h1>
    <div class="guide">
      <ol aria-label="Example steps">
        {#each ['Characters','Appearances','Relationships','Soundtrack','Scene tags','Review'] as step,i}
          <li aria-current={i===4?'step':undefined}>{i<4?'✓':i+1}　{step}</li>
        {/each}
      </ol>
      <div>
        <p>Scene tags / Flow / Progression · 5 of 6</p>
        <h2>How does the AMV develop over time?</h2>
        <p>Select all that apply. Fixture only · {answers.length} selected</p>
        <div class="answers">
          {#each flow as item}
            <Card {...item} selected={answers.includes(item.id)}
              select={()=>answers=answers.includes(item.id)?answers.filter(id=>id!==item.id):[...answers,item.id]}>
              {#snippet art()}<Artwork {item}/>{/snippet}
            </Card>
          {/each}
        </div>
        <footer><button disabled>← Back</button><button onclick={()=>answers=[]}>Clear selection</button>
          <button disabled>Continue →</button><p>Step navigation preview only</p></footer>
      </div>
    </div>
  </section>
{:else if example==='Metadata editor'}
  <section>
    <h1>Metadata editor</h1>
    <h2>Tag definition · Example</h2>
    <form onsubmit={event=>{event.preventDefault();confirm?.show()}}>
      <label>Display name<input bind:value={draft.name} required pattern=".*\S.*"/></label>
      <label>Primary category<input readonly value="Characters / Appearance / Accessories"/></label>
      <label>Allowed scope<select bind:value={draft.scope}><option>Appearance</option><option>Scene</option></select></label>
      <label>Slot name<input bind:value={draft.slot} required pattern=".*\S.*"/></label>
      <label>Entity type<select bind:value={draft.type}><option>Appearance</option><option>Character</option></select></label>
      <label>Cardinality<select bind:value={draft.count}><option>Exactly 1</option><option>One or more</option></select></label>
      <Notice kind="conflict" message="Example conflict · A native tag change needs review. Library writes are disabled."/>
      {#if changes.length}<Notice kind="unsaved" message="Unsaved changes"/>
      {:else if saved}<Notice kind="success" message="Example saved."/>{/if}
      <footer>
        <button type="button" onclick={()=>{draft={...baseline};saved=false}}>Discard</button>
        <button data-primary disabled={!changes.length}>Review changes</button>
      </footer>
    </form>
    <Confirm bind:this={confirm} title="Review fixture changes" action="Save example"
      confirm={()=>{baseline={...draft};saved=true}}>
      <Review {changes}/>
    </Confirm>
  </section>
{/if}

<style>
  section { padding:var(--margin) }
  .heading { padding:16px 16px 0 }
  .record { display:grid; grid-template-columns:min(38%,320px) minmax(0,1fr); gap:16px; margin-top:12px }
  .record p:first-child { text-transform:capitalize }
  @media(max-width:600px) { .record { grid-template-columns:minmax(0,1fr) } }
  section h2:not(:first-child),h3 { margin:16px 0 8px }
  h3 { font-size:14px }
  .detail,.guide { display:grid; grid-template-columns:minmax(0,3fr) minmax(0,2fr); gap:16px; margin-top:12px }
  .guide { grid-template-columns:220px minmax(0,1fr) }
  .people,.answers { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px }
  .answers { grid-template-columns:repeat(auto-fill,minmax(min(100%,140px),1fr)); margin-top:16px }
  .chips,footer { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
  footer { margin-top:16px }
  p,.player { color:var(--sub); font-size:13px; margin:4px 0 }
  .player { padding:8px; border-top:2px solid var(--accent); background:var(--panel) }
  .tabs { border-bottom:1px solid var(--line); padding-bottom:8px }
  b,.back,li[aria-current] { color:var(--accent) }
  section .back { border:0; background:none; padding-left:0 }
  ol { margin:0; padding:0 12px 0 0; list-style:none; border-right:1px solid var(--line) }
  li { border-bottom:1px solid var(--line); padding:12px 4px; color:var(--sub) }
  form { max-width:780px; display:grid; gap:12px; margin-top:20px }
  label { display:grid; grid-template-columns:160px minmax(0,1fr); align-items:center; gap:8px; color:var(--sub) }
  form footer { justify-content:space-between; margin:0 }
  @media(max-width:900px) {
    .guide,.detail,label { grid-template-columns:minmax(0,1fr) }
    ol { display:flex; flex-wrap:wrap; gap:4px; border:none }
    li { padding:4px }
  }
</style>
