<script lang="ts">
  import type {Scene} from '../../core/model'
  import {removableTag} from '../../core/sceneEdit'
  import type {Named} from '../../adapters/stash/probe'
  import type {SceneTag,TagEdits} from '../../adapters/stash/sceneEdit'
  import Notice from '../shared/Notice.svelte'

  let {tags,doc,edits=$bindable(),load}:{
    tags:Named[],doc:Scene,edits:TagEdits,load:()=>Promise<SceneTag[]>
  }=$props()
  const id=$props.id()
  let input:HTMLInputElement
  let menu=$state<HTMLDivElement>(),height=$state(window.innerHeight)
  $effect(()=>{
    if(menu && !loading && height) menu.scrollIntoView({block:'nearest'})
  })
  let choices=$state.raw<SceneTag[]>(),query=$state(''),open=$state(false),loading=$state(false)
  let active=$state(0),error=$state('')
  const matches=$derived.by(()=>{
    const text=query.trim().toLowerCase()
    const used=new Set([...tags.map(t=>t.id),...edits.add.map(t=>t.id),...edits.remove])
    return choices?.filter(t=>!used.has(t.id) && t.name.toLowerCase().includes(text))??[]
  })
  async function show(){
    open=true
    if(choices || loading) return
    loading=true
    error=''
    try {choices=await load()}
    catch {error='Cannot load scene tags. Check access and tag definitions.'}
    finally {loading=false}
  }
  function pick(tag:SceneTag){
    edits.add.push(tag)
    query=''
    active=0
    input.focus()
    open=false
  }
  function key(event:KeyboardEvent){
    if(event.isComposing) return
    if(event.key==='Escape'){open=false;return}
    if(event.key==='Enter' && open && matches[active]){
      event.preventDefault()
      pick(matches[active])
    }
    if(event.key!=='ArrowDown' && event.key!=='ArrowUp') return
    event.preventDefault()
    if(!open){void show();return}
    if(!matches.length) return
    active=(active+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length
    document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})
  }
</script>

<svelte:window bind:innerHeight={height}/>
<label for={id}>Scene tags</label>
<div class="chips">
  {#each tags as tag (tag.id)}
    {#if edits.remove.includes(tag.id)}
      <button onclick={()=>edits.remove=edits.remove.filter(i=>i!==tag.id)}><s>{tag.name}</s> · Undo</button>
    {:else if removableTag(doc,tag.id)}
      <button aria-label={'Remove '+tag.name} onclick={()=>edits.remove.push(tag.id)}>{tag.name} ×</button>
    {:else}
      <span title="Existing native or shared tag · preserved">{tag.name}</span>
    {/if}
  {/each}
  {#each edits.add as tag (tag.id)}
    <button data-primary aria-label={'Undo adding '+tag.name}
      onclick={()=>edits.add=edits.add.filter(t=>t.id!==tag.id)}>+ {tag.name} ×</button>
  {/each}
</div>
{#each doc.lastProjection?.owners??[] as owner}
  {@const id=owner.nativeId}
  {#if owner.kind==='tag' && removableTag(doc,id) && !tags.some(t=>t.id===id) && !edits.add.some(t=>t.id===id)}
    <label><input type="checkbox" checked={edits.remove.includes(id)}
      onchange={e=>edits.remove=e.currentTarget.checked?[...edits.remove,id]:edits.remove.filter(i=>i!==id)}/>
      Accept external removal of tag #{id}</label>
  {/if}
{/each}
<div class="search">
  <input {id} bind:this={input} role="combobox" autocomplete="off" aria-autocomplete="list"
    aria-expanded={open} aria-controls={id+'-list'} aria-activedescendant={open && matches[active]?id+'-'+active:undefined}
    placeholder="Search scene tags…" bind:value={query} onfocus={show} onclick={show}
    oninput={()=>{active=0;void show()}} onblur={()=>open=false} onkeydown={key}/>
  {#if open && !error}
    <div class="menu" bind:this={menu}>
      <div role="listbox" aria-label="Available scene tags" id={id+'-list'}>
        {#each matches as tag,i (tag.id)}
          <button role="option" tabindex="-1" id={id+'-'+i} aria-selected={active===i}
            onmousedown={e=>e.preventDefault()} onclick={()=>pick(tag)}>
            {tag.name} <small>#{tag.id}</small>
          </button>
        {/each}
      </div>
      {#if !matches.length}
        <small role="status">{loading?'Loading…':'No matching tags available for scene scope.'}</small>
      {/if}
    </div>
  {/if}
</div>
{#if error}<Notice kind="error" message={error} retry={()=>{input.focus();void show()}}/>{/if}
{#if edits.remove.length}
  <small>Removing a native link also affects Classic Stash. Undo it if another editor uses this tag.</small>
{/if}

<style>
  label {display:block;margin:10px 0 4px;font-weight:600}
  .chips {display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:4px}
  .chips span {background:var(--raised);border:1px solid var(--line);font-size:12px;padding:4px 6px}
  .search {position:relative}
  .search input {width:100%}
  .menu {position:absolute;inset:100% 0 auto;z-index:2;background:var(--panel);border:1px solid var(--edge);
    max-height:min(230px,40vh);overflow:auto;padding:4px}
  .menu button {border:none;width:100%;text-align:left;display:flex;justify-content:space-between;gap:8px}
  .menu button[aria-selected=true] {background:var(--active);color:var(--accent)}
  small {color:var(--sub)}
</style>
