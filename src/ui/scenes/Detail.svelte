<script lang="ts">
  import {onMount} from 'svelte'
  import {sceneReader,title,media} from '../../adapters/stash/scenes'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Notice from '../shared/Notice.svelte'
  import Media from './Media.svelte'
  import Metadata from './Metadata.svelte'
  let {id}:{id:string|null}=$props()
  let row=$state<SceneDetail|null>(), error=$state(''), retry=$state(0), selected=$state('')
  const fromResults=$derived(!!id && history.state?.smxDetail===id)
  let heading:HTMLHeadingElement
  onMount(()=>{heading.focus(); window.scrollTo(0,0)})
  $effect(()=>{
    retry
    error=''
    if(!id || !/^[1-9]\d*$/.test(id)) {row=null;return}
    const controller=new AbortController()
    sceneReader(controller.signal).detail(id).then(data=>{
      if(controller.signal.aborted) return
      row=data
      selected=data?.files[0]?.id ?? ''
    }).catch(e=>{
      if(!controller.signal.aborted) error=e.message?.startsWith('Permission')?e.message:'Could not load scene.'
    })
    return ()=>controller.abort()
  })
</script>
<section>
  <Breadcrumbs ancestors={[{label:'Scenes',href:'#scenes',back:fromResults}]} current={row?title(row):'Scene detail'}/>
  <h1 tabindex="-1" bind:this={heading}>{row?title(row):'Scene detail'}</h1>
  {#if error}
    <Notice kind="error" message={error} retry={()=>retry++}/>
  {:else if row===null}
    <Notice kind="missing" message="Scene not found."/>
  {:else if !row}
    <Notice kind="loading" message="Loading scene…"/>
  {:else}
    {@const file=row.files.find(f=>f.id===selected)}
    <div class="detail">
      <div>
        {#if !file}
          <Notice kind="missing" message="No video file available."/>
        {:else if file.id!==row.files[0].id}
          <Notice kind="missing" message="Stash v0.32.1 only streams the primary file. Select it to play this scene."/>
        {:else}
          <Media src={media(row.id,'stream',row.paths.stream)} poster={media(row.id,'screenshot',row.paths.screenshot)}/>
        {/if}
      </div>
      <div>
        {#if file}
          <label>Video file
            <select bind:value={selected}>
              {#each row.files as f,i}<option value={f.id}>{f.basename} {i===0?'(primary)':''}</option>{/each}
            </select>
          </label>
          <small>{file.width} × {file.height} · {file.duration.toFixed(1)} seconds</small>
        {/if}
        <Metadata {row}/>
      </div>
    </div>
  {/if}
  {#if fromResults}
    <button onclick={()=>history.back()}>Return to results</button>
  {:else}<a href="#scenes">Return to scenes</a>{/if}
</section>
<style>
  section {padding:var(--margin);display:grid;grid-template-columns:minmax(0,1fr);gap:12px;justify-items:start}
  .detail {width:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,22%);gap:16px}
  select {width:100%;margin:4px 0;display:block}
  small {color:var(--sub)}
  a {color:var(--accent)}
  @media(max-width:900px){.detail {grid-template-columns:minmax(0,1fr)}}
</style>
