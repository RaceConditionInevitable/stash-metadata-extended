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

<section>
  <Breadcrumbs ancestors={[{label:origin==='#unknown-characters'?'Unknown Characters':'Character occurrences',href:origin,back:depth===1}]} current={name}/>
  <h1 tabindex="-1" bind:this={heading}>{name}</h1>
  {#if depth}<button onclick={()=>history.go(-depth)}>Return to results</button>{/if}
  {#if error}
    <Notice kind={error.startsWith('Permission')?'permission':'error'} message={error} retry={()=>retry++}/>
    {#if characterRoute(hash)}<a href={'#scenes/'+characterRoute(hash)?.scene}>Open source scene to inspect or repair</a>{/if}
  {:else if entry===null}
    <Notice kind="missing" message="Character or appearance not found in this scene."/>
  {:else if !entry || !row}
    <Notice kind="loading" message="Loading character…"/>
  {:else}
    {@const character=entry.character}
    {@const look=entry.look}
    <div class="detail">
      <Portrait {entry}/>
      <div>
        <a href={'#scenes/'+entry.scene} onclick={sourceScene}>Source scene · {entry.title} #{entry.scene}</a>
        {#if look}
          <p><button onclick={()=>visit({...entry!,look:undefined},origin,depth?depth+1:0)}>Character · {characterTitle}</button></p>
          <p>{look.intervals.map(t=>t.start+'–'+t.end+' s').join(', ') || (look.timing==='whole-file'?'Whole file':'Timing unknown')}</p>
        {/if}
        {#if character.identityStatus==='unknown'}
          <p>Local unknown · {character.label}</p>
          <button data-primary onclick={identify}>Identify</button>
        {:else if entry.person}
          <p><a href={performerLink(entry.person.id)}>Global character · {entry.person.name} (#{entry.person.id})</a></p>
          {#if !row.performers.some(person=>person.id===entry?.person?.id)}
            <Notice kind="conflict" message="The global character exists, but its native scene link is missing."/>
          {/if}
        {:else}
          <Notice kind="missing" message={'Missing performer #'+character.performerId+'. Open the source scene to repair the link.'}/>
        {/if}
        {#if character.notes}<p class="notes">{character.notes}</p>{/if}
        <h2>Relationships</h2>
        <Facts {row} character={character.id} appearance={look?.id} performer={character.performerId??undefined}/>
        <h2>References</h2>
        {#if (look??character).references?.length}
          <References item={look??character} uploads={[]} editing={false} add={()=>{}} remove={()=>{}} working={()=>{}}/>
        {:else}<p>No references saved.</p>{/if}
        {#if !look}
          <h2>Appearances ({entry.variants.length})</h2>
          <MediaGrid size={180}>
            {#each entry.variants as variant (variant.id)}
              {@const item={...entry,look:variant}}
              <Portrait entry={item} open={()=>visit(item,origin,depth?depth+1:0)}/>
            {/each}
          </MediaGrid>
        {/if}
      </div>
    </div>
  {/if}
</section>
<style>
  section {padding:var(--margin)}
  section h1,h2 {margin:12px 0}
  .detail {display:grid;grid-template-columns:minmax(180px,22%) minmax(0,1fr);gap:20px;margin-top:16px}
  .notes {white-space:pre-wrap}
  a {color:var(--accent)}
  p {color:var(--sub)}
  @media(max-width:700px){.detail {grid-template-columns:minmax(0,1fr)}.detail > :global(article){max-width:250px}}
</style>
