<script lang="ts">
  import {returnToResults,type WorkflowMode} from '../../plugin/routes'
  import {onMount} from 'svelte'
  import {sceneReader,title,media} from '../../adapters/stash/scenes'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Notice from '../shared/Notice.svelte'
  import TagChip from '../shared/TagChip.svelte'
  import Media from './Media.svelte'
  import Editor from './Editor.svelte'
  let {id,guard,focusId,mode}:{mode?:WorkflowMode,focusId?:string,id:string|null,guard:(value:boolean)=>void}=$props()
  let row=$state<SceneDetail|null>(), error=$state(''), retry=$state(0), selected=$state('')
  const fromResults=$derived(!!id && history.state?.smxDetail===id)
  const fromGuide=$derived(fromResults?!!history.state?.smxGuided:mode==='guided')
  let video=$state<HTMLVideoElement>(),editing=$state(false)
  let heading:HTMLElement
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
<section tabindex="-1" bind:this={heading} aria-label="Scene detail">
  <h1>{row?title(row):mode==='guided'?'Guided Tagger':'Scenes'}</h1>
  <Breadcrumbs ancestors={[{label:fromGuide?'Guided Tagger':'Scenes',href:fromGuide?'#guided-tagger':'#scenes',back:fromResults && returnToResults}]} current={row?title(row):'Scene detail'}/>

  {#if error}
    <Notice kind="error" message={error} retry={()=>retry++}/>
  {:else if row===null}
    <Notice kind="missing" message="Scene not found."/>
  {:else if !row}
    <Notice kind="loading" message="Loading scene…"/>
  {:else}
    {@const scene=row}
    {@const file=row.files.find(f=>f.id===selected)}
    <Editor {mode} {row} {focusId} primary={!!file && file.id===row.files[0]?.id} {video}
      update={value=>row=value} guard={value=>{editing=value;guard(value)}}>
      {#snippet player(count)}
        <div class="playback" class:editing>
          {#if !file}
            <Notice kind="missing" message="No video file available."/>
          {:else if file.id!==scene.files[0].id}
            <Notice kind="missing" message="Stash v0.32.1 only streams the primary file. Select it to play this scene."/>
          {:else}
            <Media bind:video src={media(scene.id,'stream',scene.paths.stream)} sceneId={scene.id} screenshot={scene.paths.screenshot}/>
          {/if}

          <div class="facts">
            {#if file}<span>{file.width} × {file.height} · {file.duration.toFixed(1)} seconds</span>{/if}
            {#if count!==undefined}<span>{count} {count===1?'character':'characters'}</span>{/if}
            {#if scene.date}<span>{scene.date}</span>{/if}
          </div>
          {#snippet nativeTags()}
            <div class="tags">
              {#each scene.tags as tag}<TagChip label={tag.name}/>{:else}<small>None listed</small>{/each}
            </div>
          {/snippet}
          {#if editing}<details><summary>Native scene tags ({scene.tags.length})</summary>{@render nativeTags()}</details>
          {:else}<h3>Native scene tags</h3>{@render nativeTags()}{/if}
          {#if file}
            {#if scene.files.length>1}
              <label>Video file
                <select disabled={editing} bind:value={selected}>
                  {#each scene.files as f,i}<option value={f.id}>{f.basename} {i===0?'(primary)':''}</option>{/each}
                </select>
              </label>
            {:else}<small class="filename">{file.basename}</small>{/if}
          {/if}
        </div>
      {/snippet}
    </Editor>
  {/if}
  {#if fromResults}
    <button onclick={returnToResults}>Return to results</button>
  {:else if fromGuide}<a href="#guided-tagger">Return to Guided Tagger</a>
  {:else}<a href="#scenes">Return to scenes</a>{/if}
</section>
<style>
  section {padding:var(--margin);display:grid;grid-template-columns:minmax(0,1fr);gap:8px;align-items:start;overflow-wrap:anywhere}
  section>button,section>a {justify-self:start}
  .playback {min-width:0}
  .facts,.tags {display:flex;flex-wrap:wrap;gap:6px}
  .facts,small {color:var(--sub);font-size:12px}
  .facts span+span::before {content:'·';margin-right:6px}
  h3 {font-size:14px;margin:16px 0 8px}
  label,.filename {display:block;margin-top:8px}
  .editing details{margin-top:4px;color:var(--sub);font-size:12px}.editing summary{cursor:pointer}.editing .filename{margin-top:4px}
  @media(min-width:1001px){.editing :global(video){max-height:48vh}}
  .playback select {margin-left:8px;max-width:75%}
  a {color:var(--accent)}
</style>
