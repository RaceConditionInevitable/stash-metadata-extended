<script lang="ts">
  import { onMount, setContext, tick } from "svelte";
  import { resolveRoute, routes, preview, sceneKey, workflow, performerRoute } from "../plugin/routes";
  import Dashboard from "./dashboard/Workspace.svelte";
  import Songs from "./songs/Library.svelte";
  import RuleLibrary from "./rules/Library.svelte";
  import Gallery from "./characters/Gallery.svelte";
  import CharacterDetail from "./characters/Detail.svelte";
  import GlobalGallery from "./characters/GlobalGallery.svelte";
  import GlobalDetail from "./characters/GlobalDetail.svelte";
  import Saved from "./scenes/Saved.svelte";
  import Scenes from "./scenes/Scenes.svelte";
  import Taxonomy from "./taxonomy/Taxonomy.svelte";
  import Settings from "./settings/Settings.svelte";
  import Theme from "./shared/Theme.svelte";
  import Notice from "./shared/Notice.svelte";
  import { preferencesState } from "../adapters/stash/preferences";
  import { clonePreferences, defaultPreferences, parseNavOverride, parseSplitOverride } from "../core/preferences";
  import { preferencesContext, navStorageKey, splitStorageKey, type PreferencesStore } from "./preferences";

  let editingScene=false
  let sceneEntry:unknown
  let hash = $state(window.location.hash);
  let current = $derived(resolveRoute(hash));
  let nav: HTMLElement;
  let toggle: HTMLButtonElement;
  let example = $state(preview && window.location.hash.startsWith('#'+preview.id+'/')?'Components':'Scenes')
  let previewTheme = $state<'dark'|'light'|undefined>(undefined)
  let width = $state(window.innerWidth)
  const compact = $derived(width <= 700)

  function readLocal(key:string) {
    try { return {value:localStorage.getItem(key),ok:true} }
    catch { return {value:null,ok:false} }
  }
  const initialNav=readLocal(navStorageKey),initialSplit=readLocal(splitStorageKey)
  let preferenceRequest:AbortController|undefined
  const preferences=$state<PreferencesStore>({
    preferences:clonePreferences(defaultPreferences),
    verified:false,hasVerified:false,loading:true,settled:false,error:'',
    navOverride:parseNavOverride(initialNav.value),
    splitOverride:parseSplitOverride(initialSplit.value),
    storageAvailable:initialNav.ok&&initialSplit.ok,
    retry:()=>loadPreferences(),
    applyVerified:(saved)=>{
      preferences.preferences=clonePreferences(saved)
      preferences.verified=true;preferences.hasVerified=true
      preferences.error='';preferences.loading=false;preferences.settled=true
    },
    setNavOverride:(value)=>{
      preferences.navOverride=value
      try {
        if(value===undefined)localStorage.removeItem(navStorageKey)
        else localStorage.setItem(navStorageKey,value?'1':'0')
      } catch { preferences.storageAvailable=false }
    },
    setSplitOverride:(value)=>{
      const next=value===undefined?undefined:Math.max(35,Math.min(65,value))
      preferences.splitOverride=next
      try {
        if(next===undefined)localStorage.removeItem(splitStorageKey)
        else localStorage.setItem(splitStorageKey,String(next))
      } catch { preferences.storageAvailable=false }
    },
    clearLocalOverrides:()=>{
      try {
        localStorage.removeItem(navStorageKey)
        localStorage.removeItem(splitStorageKey)
      } catch { preferences.storageAvailable=false }
      preferences.navOverride=undefined
      preferences.splitOverride=undefined
    }
  })
  setContext(preferencesContext,preferences)

  async function loadPreferences(){
    preferenceRequest?.abort()
    const request=new AbortController()
    preferenceRequest=request
    preferences.loading=true;preferences.error=''
    try {
      const fresh=await preferencesState(request.signal)
      if(request.signal.aborted)return
      preferences.preferences=clonePreferences(fresh)
      preferences.verified=true;preferences.hasVerified=true;preferences.error=''
    } catch(error) {
      if(request.signal.aborted)return
      preferences.verified=false
      preferences.error=error instanceof Error&&error.message?error.message:'Preferences could not be read or validated.'
    } finally {
      if(preferenceRequest===request){
        preferences.loading=false;preferences.settled=true
      }
    }
  }
  onMount(()=>{
    void loadPreferences()
    return ()=>preferenceRequest?.abort()
  })

  let drawer = $state(false)
  const savedExpanded=$derived(preferences.preferences.values.display.navigation==='expanded')
  const expanded=$derived(preferences.navOverride??savedExpanded)
  const open = $derived(compact ? drawer : expanded)
  const theme=$derived(previewTheme??preferences.preferences.values.display.theme)
  const density=$derived(preferences.preferences.values.display.density)
  const banner=$derived.by(()=>{
    if(!preferences.error)return ''
    const active=preferences.hasVerified?'Last verified preferences are active.':'Built-in preference defaults are active.'
    return `Preferences unavailable: ${preferences.error} ${active} Settings is read-only until a valid read.`
  })
  $effect(()=>{if(!compact) drawer=false})
  const byId=(id:string)=>routes.find(route=>route.id===id)!
  const groups = [
    {label:'Library', items:['dashboard','scenes','characters','unknown-characters','categories','all-tags','songs','unknown-songs'].map(byId)},
    {label:'Workflow', items:['guided-tagger','queue','saved-filters'].map(byId)},
    {label:'Configuration', items:['rules-profiles','settings'].map(byId)},
    ...(preview ? [{label:'Development',items:[preview]}] : [])
  ]
  async function toggleNav() {
    if (compact) {
      drawer=!drawer
      await tick()
      if (drawer) nav.querySelector('a')?.focus()
      else toggle.focus()
    } else {
      preferences.setNavOverride(!expanded)
    }
  }
  async function navigate() {
    const next=window.location.hash
    const switching=workflow(next) && sceneKey(next)===sceneKey(hash)
    if(editingScene && next!==hash && !switching && !(hash.startsWith("#rules-profiles") && next.startsWith("#rules-profiles")) && !(hash.startsWith("#queue") && next.startsWith("#queue"))) {
      if(!window.confirm(workflow(hash)?'Leave editing? Keep the recovery copy in this tab.':'Discard unsaved edits?')) {
        history.pushState(sceneEntry,'',hash)
        return
      }
      editingScene=false
    }
    drawer=false
    hash = window.location.hash;
    if (preview && hash.startsWith("#"+preview.id+"/")) example="Components"
    await tick();
    if (current !== preview && preferences.settled) document.querySelector<HTMLElement>('main h1')?.focus();
  }
</script>

<svelte:head><title>{current.title} · SMX</title></svelte:head>
<svelte:window bind:innerWidth={width} onbeforeunload={e=>{if(editingScene) e.preventDefault()}} onhashchange={navigate} onkeydown={e=>{
  if (compact && drawer && e.key==='Escape') void toggleNav()
}} />

<Theme mode={theme} density={density}>
  <header>
    <button class="toggle" bind:this={toggle} aria-label="Toggle navigation" aria-expanded={open}
      aria-controls="sections" onclick={toggleNav} title="Toggle navigation">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg>
    </button>
    <strong>SMX</strong><span>Stash Metadata Extended</span>
    {#if import.meta.env.MODE==='playground' && current===preview}
      <small>Fixture<span> data</span></small>
      <select aria-label="Fixture view" bind:value={example} onchange={()=>{
        if(hash!=='#'+current.id) location.hash=current.id
        window.scrollTo(0,0)
      }}>
        {#each ['Scenes','Characters','Unknown Characters','All Tags','Categories','Songs','Scene detail','Guided Tagger','Metadata editor','Components'] as name}
          <option>{name}</option>
        {/each}
      </select>
      <select aria-label="Colour scheme" value={theme} onchange={event=>previewTheme=event.currentTarget.value as 'dark'|'light'}><option value="dark">Graphite</option><option value="light">Light</option></select>
    {/if}
    <a class="classic" href="../../../">Classic Stash <span aria-hidden="true">↗</span></a>
  </header>
  {#if compact && drawer}
    <button class="backdrop" aria-label="Close navigation" onclick={toggleNav}></button>
  {/if}
  <nav aria-label="SMX" id="sections" bind:this={nav} class:open>
    {#each groups as group}
      <div role="group" aria-label={group.label}>
        {#if open}<small>{group.label}</small>{/if}
        {#each group.items as route (route.id)}
          <a href={"#" + route.id} title={route.title} aria-label={route.title}
            onclick={()=>{if (drawer) {drawer=false;toggle.focus()}}}
            aria-current={current.id === route.id ? "page" : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d={route.icon}/></svg>
            <span>{route.title}</span>
          </a>
        {/each}
      </div>
    {/each}
  </nav>
  <main inert={compact && drawer} class:wide={expanded}>
    {#if !preferences.settled}
      <div class="pref-state"><Notice kind="loading" message="Loading preferences…"/></div>
    {:else}
      {#if preferences.error}
        <div class="pref-banner"><Notice kind="partial" message={banner} retry={()=>void preferences.retry()}/></div>
      {/if}
      {#if import.meta.env.MODE === "playground" && current === preview}
        {#await import("./dev/Preview.svelte") then module}
          <module.default {hash} root={"#" + current.id} bind:example />
        {/await}
      {:else if current.id==="songs" || current.id==="unknown-songs"}
        {#key current.id}<Songs {hash} guard={value=>{editingScene=value;sceneEntry=history.state}}/>{/key}
      {:else if current.id==="rules-profiles"}
        <RuleLibrary {hash} guard={value=>{editingScene=value;sceneEntry=history.state}}/>
      {:else if current.id==="settings"}
        <Settings guard={value=>{editingScene=value;sceneEntry=history.state}}/>
      {:else if current.id==="saved-filters"}
        <Saved/>
      {:else if current.id==="scenes" || current.id==="guided-tagger"}
        {#key sceneKey(hash)}<Scenes {hash} guard={value=>{editingScene=value;sceneEntry=history.state}}/>{/key}
      {:else if current.id==="characters" || current.id==="unknown-characters"}
        {#key hash}
          {@const global=performerRoute(hash)}
          {#if hash==="#characters"}
            <GlobalGallery/>
          {:else if global}
            <GlobalDetail id={global.id} edit={global.edit} guard={value=>{editingScene=value;sceneEntry=history.state}}/>
          {:else if hash==="#characters/occurrences" || hash==="#unknown-characters"}
            <Gallery unknown={hash==="#unknown-characters"}/>
          {:else}
            <CharacterDetail {hash} guard={value=>{editingScene=value;sceneEntry=history.state}}/>
          {/if}
        {/key}
      {:else if current.id==="categories" || current.id==="all-tags"}
        <Taxonomy {hash} guard={value=>{editingScene=value;sceneEntry=history.state}}/>
      {:else}
        {#key current.id}<Dashboard {hash} guard={value=>{editingScene=value;sceneEntry=history.state}}/>{/key}
      {/if}
    {/if}
  </main>
</Theme>

<style>
  :global(body) { margin:0 }
  header,nav { position:fixed; background:var(--panel); z-index:6; color:var(--sub) }
  header { inset:0 0 auto; display:flex; align-items:center; gap:12px; height:var(--bar);
    border-bottom:1px solid var(--line); padding-right:12px; font-size:13px; z-index:7 }
  header .toggle { border:0; width:var(--rail); display:grid; place-items:center; color:var(--sub) }
  strong { color:var(--accent); font-size:17px; letter-spacing:.04em; margin-left:-8px }
  small { font-size:11px; text-transform:uppercase; letter-spacing:.06em }
  header small { margin-left:auto }
  header .classic { margin-left:auto; padding:5px 10px; color:var(--ink); border:1px solid var(--edge);
    border-radius:var(--radius); min-height:var(--control); display:flex; align-items:center; gap:6px }
  header select { max-width:160px }
  header select + .classic { margin-left:4px }
  nav { inset:var(--bar) auto 0 0; width:var(--rail); overflow-y:auto; overscroll-behavior:contain;
    border-right:1px solid var(--line); font-size:13px }
  nav.open { width:var(--expanded) }
  nav div { padding:8px 0 }
  nav div+div { border-top:1px solid var(--line) }
  nav small { display:block; padding:4px 12px 8px }
  a { text-decoration:none }
  nav div a { display:flex; gap:10px; align-items:center; min-height:38px; padding:4px 10px; color:var(--sub);
    border-left:3px solid transparent }
  nav:not(.open) a { justify-content:center; padding:0 3px 0 0 }
  nav:not(.open) span { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%) }
  nav div a:hover,header a:hover { background:var(--raised); color:var(--ink) }
  nav div a[aria-current] { border-color:currentColor; color:var(--accent); background:var(--active) }
  nav a:focus-visible { outline-offset:-3px }
  svg { width:18px; height:18px; flex:none; fill:none; stroke:currentColor; stroke-width:1.65; stroke-linejoin:round }
  main { margin-left:var(--rail); padding-top:var(--bar); min-height:100dvh; overflow-wrap:anywhere }
  main.wide { margin-left:var(--expanded) }
  .pref-state,.pref-banner { padding:var(--margin) var(--margin) 0 }
  .pref-state { padding-top:var(--margin) }
  @media(max-width:700px) {
    header>span,header:has(select) strong,header select+select,nav:not(.open) { display:none }
    nav div a { min-height:44px }
    main,main.wide { margin-left:0 }
    .backdrop { position:fixed; inset:var(--bar) 0 0; width:100%; background:var(--scrim); border:0; z-index:5 }
    header { gap:8px; padding-right:8px }
    header small { font-size:10px }
    header select { flex:1; max-width:180px }
    header .classic { padding:4px; font-size:12px }
  }
  @media(max-width:850px) { header>span {display:none} }
  @media(max-width:460px) { header small span { display:none } header .toggle { order:-1; width:40px } }
</style>
