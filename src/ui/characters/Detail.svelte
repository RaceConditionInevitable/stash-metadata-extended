<script lang="ts">
  import {onMount} from 'svelte'
  import {characterRoute,performerLink} from '../../plugin/routes'
  import {characterLibrary} from '../../adapters/stash/characters'
  import {sceneReader} from '../../adapters/stash/scenes'
  import type {SceneDetail} from '../../adapters/stash/probe'
  import type {Entry} from '../../core/characters'
  import {visit} from './gallery'
  import Portrait from './Portrait.svelte'
  import {characterName} from '../../core/identity'
  import {performerRepository} from '../../adapters/stash/performers'
  import MediaGrid from '../shared/MediaGrid.svelte'
  import Breadcrumbs from '../shared/Breadcrumbs.svelte'
  import Notice from '../shared/Notice.svelte'
  import Facts from '../scenes/Facts.svelte'
  import References from '../scenes/References.svelte'

  let {hash,guard}:{hash:string,guard:(v:boolean)=>void}=$props()
  const origin=history.state?.galleryOrigin==='#unknown-characters'?'#unknown-characters':'#characters/occurrences'
  const depth=Number.isSafeInteger(history.state?.depth) && history.state.depth>0?history.state.depth:0
  let row=$state.raw<SceneDetail>(),entry=$state.raw<Entry|null>(),retry=$state(0),error=$state('')
  let heading:HTMLHeadingElement
  onMount(()=>{heading.focus();window.scrollTo(0,0)})
  $effect(()=>{
    const route=characterRoute(hash)
    retry
    error=''
    entry=undefined
    if(!route) {entry=null;return}
    const {scene,character,appearance}=route
    const controller=new AbortController()
    const signal=controller.signal
    async function load(){
      const source=await sceneReader(signal).detail(scene)
      if(!source) return null
      const library=await characterLibrary(signal)
      const records=library.records(source)
      // Appearance IDs remain stable when their parent occurrence is merged.
      const identity=appearance?records.find(r=>r.variants.some(a=>a.id===appearance)):
        records.find(r=>r.character.id===character)
      if(!identity) return null
      if(!identity.person&&identity.character.performerId)
        identity.person=await performerRepository(signal).get(identity.character.performerId)??undefined
      const look=identity.variants.find(a=>a.id===appearance)
      if(appearance && !look) return null
      if(signal.aborted) return null
      row=source
      return {...identity,look}
    }
    load().then(result=>{if(!signal.aborted) entry=result}).catch(e=>{
      if(!signal.aborted) error=e instanceof Error?e.message:'Cannot read this character.'
    })
    return ()=>controller.abort()
  })
  function sourceScene(event:MouseEvent){
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !entry) return
    event.preventDefault()
    history.pushState({smxCharacter:entry.character.id},'','#scenes/'+entry.scene)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  function identify(){
    if(!entry)return
    guard(false)
    history.pushState({smxIdentify:entry.character.id,smxOriginOccurrence:true},'','#scenes/'+entry.scene+'/edit')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  const characterTitle=$derived(entry?characterName(entry.character,entry.person?[entry.person]:[]):'Character detail')
  const name=$derived(entry?.look?.label??characterTitle)
</script>

<section class="smx-page">
  <Breadcrumbs ancestors={[{label:origin==='#unknown-characters'?'Unknown Characters':'Character occurrences',href:origin,back:depth===1}]} current={name}/>
  <header class="smx-page-head">
    <div class="smx-title-block">
      <h1 tabindex="-1" bind:this={heading} class="smx-page-title">{name}</h1>
      {#if entry && row}<p class="smx-meta">{entry.look?'Appearance':'Character'} · Scene #{entry.scene} · {entry.title}</p>{/if}
    </div>
    <div class="smx-actions">
      {#if entry && entry.character.identityStatus==='unknown'}<button data-primary onclick={identify}>Identify</button>{/if}
      {#if depth}<button onclick={()=>history.go(-depth)}>Return to results</button>{/if}
    </div>
  </header>
  {#if error}
    <Notice kind={error.startsWith('Permission')?'permission':'error'} message={error} retry={()=>retry++}/>
    {#if characterRoute(hash)}<a class="smx-action-link" href={'#scenes/'+characterRoute(hash)?.scene}>Open source scene to inspect or repair</a>{/if}
  {:else if entry===null}
    <Notice kind="missing" message="Character or appearance not found in this scene."/>
  {:else if !entry || !row}
    <Notice kind="loading" message="Loading character…"/>
  {:else}
    {@const character=entry.character}
    {@const look=entry.look}
    <div class="detail">
      <Portrait {entry}/>
      <div class="detail-copy">
        <a class="smx-action-link" href={'#scenes/'+entry.scene} onclick={sourceScene}>Source scene · {entry.title} #{entry.scene}</a>
        {#if look}
          <p class="smx-meta"><button class="smx-button-link smx-button--compact" onclick={()=>visit({...entry!,look:undefined},origin,depth?depth+1:0)}>Character · {characterTitle}</button></p>
          <p class="smx-meta">{look.intervals.map(t=>t.start+'–'+t.end+' s').join(', ') || (look.timing==='whole-file'?'Whole file':'Timing unknown')}</p>
        {/if}
        {#if character.identityStatus==='unknown'}
          <p class="smx-meta">Local unknown · {character.label}</p>
        {:else if entry.person}
          <p class="smx-meta"><a class="smx-action-link" href={performerLink(entry.person.id)}>Global character · {entry.person.name} (#{entry.person.id})</a></p>
          {#if !row.performers.some(person=>person.id===entry?.person?.id)}
            <Notice kind="conflict" message="The global character exists, but its native scene link is missing."/>
          {/if}
        {:else}
          <Notice kind="missing" message={'Missing performer #'+character.performerId+'. Open the source scene to repair the link.'}/>
        {/if}
        {#if character.notes}<p class="notes">{character.notes}</p>{/if}
        <section class="smx-section smx-section-divided">
          <div class="smx-section-head"><h2 class="smx-section-title">Relationships</h2></div>
          <Facts {row} character={character.id} appearance={look?.id} performer={character.performerId??undefined}/>
        </section>
        <section class="smx-section smx-section-divided">
          <div class="smx-section-head"><h2 class="smx-section-title">References</h2></div>
          {#if (look??character).references?.length}
            <References item={look??character} uploads={[]} editing={false} add={()=>{}} remove={()=>{}} working={()=>{}}/>
          {:else}<p class="smx-meta">No references saved.</p>{/if}
        </section>
        {#if !look}
          <section class="smx-section smx-section-divided">
            <div class="smx-section-head"><h2 class="smx-section-title">Appearances ({entry.variants.length})</h2></div>
            <MediaGrid size={180}>
              {#each entry.variants as variant (variant.id)}
                {@const item={...entry,look:variant}}
                <Portrait entry={item} open={()=>visit(item,origin,depth?depth+1:0)}/>
              {/each}
            </MediaGrid>
          </section>
        {/if}
      </div>
    </div>
  {/if}
</section>
<style>
  .detail {display:grid;grid-template-columns:minmax(150px,230px) minmax(0,1fr);gap:var(--space-4);align-items:start;margin-top:var(--space-2)}
  .detail-copy {display:grid;gap:var(--space-3);align-content:start;min-width:0}
  .detail-copy > p {margin:0}
  .detail :global(.smx-section){gap:var(--space-2)}
  .notes {white-space:pre-wrap}
  @media(max-width:700px){.detail {grid-template-columns:minmax(0,1fr)}.detail > :global(article){max-width:230px}}
</style>
