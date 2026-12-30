<script lang="ts">
  import {onDestroy,onMount,tick} from 'svelte'
  import {readRules} from '../../adapters/stash/rules'
  import {preferencesState,PreferencesConflict,PreferencesRetry,PreferencesUnverified} from '../../adapters/stash/preferences'
  import {
    browseBounds,browseKinds,clonePreferenceValues,clonePreferences,defaultPreferenceValues,
    preferenceValuesEqual,preferenceValuesSchema,preferencesSchema,type PreferenceValues,type Preferences
  } from '../../core/preferences'
  import {dashboardSectionTitle} from '../dashboard/config'
  import {usePreferences} from '../preferences'
  import Notice from '../shared/Notice.svelte'
  import Confirm from '../shared/Confirm.svelte'

  let {guard=()=>{}}:{guard?:(dirty:boolean)=>void}=$props()
  const prefs=usePreferences()
  const controller=new AbortController()
  let heading=$state<HTMLHeadingElement>()
  let base=$state<Preferences>(clonePreferences(prefs.preferences))
  let draft=$state<PreferenceValues>(clonePreferenceValues(prefs.preferences.values))
  const dirty=$derived(!preferenceValuesEqual(draft,base.values))
  let ruleProfiles=$state<{id:string,label:string}[]>([])
  let profilesLoading=$state(true),profilesError=$state('')
  let busy=$state(false),busyText=$state('')
  let statusMessage=$state('')
  let notice=$state<{kind:'partial'|'error'|'conflict'|'success',message:string,retry?:boolean}|undefined>()
  let requiresReload=$state(false)
  let cancelConfirm:Confirm,resetConfirm:Confirm,overrideConfirm:Confirm
  let layoutList=$state<HTMLDivElement>()

  const browseLabels:Record<typeof browseKinds[number],string>={scene:'Scenes',character:'Characters',tag:'Tags',category:'Categories',song:'Songs'}
  const valuesValid=$derived(preferenceValuesSchema.safeParse(draft).success)
  const profileKnown=$derived(ruleProfiles.some(profile=>profile.id===draft.tagging.profile))
  const draftValid=$derived(valuesValid&&profileKnown)
  const canSave=$derived(prefs.verified&&!busy&&!requiresReload&&dirty&&draftValid)
  const canReset=$derived(prefs.verified&&!busy&&!requiresReload&&!profilesLoading&&!profilesError)
  const localOverrideActive=$derived(prefs.navOverride!==undefined||prefs.splitOverride!==undefined)
  const overrideSummary=$derived.by(()=>{
    const parts:string[]=[]
    if(prefs.navOverride!==undefined)parts.push(`desktop navigation ${prefs.navOverride?'expanded':'collapsed'}`)
    if(prefs.splitOverride!==undefined)parts.push(`player split ${Math.round(prefs.splitOverride)}%`)
    return parts.join(' and ')
  })
  const liveStatus=$derived.by(()=>{
    if(!prefs.verified)return 'Read-only until preferences are read and validated.'
    if(busy)return busyText||'Working…'
    if(statusMessage)return statusMessage
    return dirty?'Unsaved changes':'Saved preferences active.'
  })

  onMount(()=>{
    void loadProfiles()
    heading?.focus({preventScroll:true})
  })
  onDestroy(()=>{controller.abort();guard(false)})
  $effect(()=>guard(dirty))
  $effect(()=>{
    const context=prefs.preferences
    if(!prefs.verified)return
    if(context.revision===base.revision&&preferenceValuesEqual(context.values,base.values))return
    if(busy||dirty)return
    base=clonePreferences(context)
    draft=clonePreferenceValues(context.values)
    notice=undefined
    requiresReload=false
  })

  function errorMessage(error:unknown,fallback='Could not save preferences.'){
    return error instanceof Error&&error.message?error.message:fallback
  }
  async function loadProfiles(){
    profilesLoading=true;profilesError=''
    try {
      const config=await readRules(controller.signal)
      if(controller.signal.aborted)return
      ruleProfiles=config.profiles
    } catch(error) {
      if(!controller.signal.aborted)profilesError=errorMessage(error,'Profiles unavailable.')
    } finally {
      if(!controller.signal.aborted)profilesLoading=false
    }
  }
  function changed(){
    statusMessage=''
    if(notice?.kind==='success')notice=undefined
  }
  function updateSection(index:number,change:(row:PreferenceValues['dashboard'][number])=>PreferenceValues['dashboard'][number]){
    draft={...draft,dashboard:draft.dashboard.map((row,at)=>at===index?change(row):row)}
    changed()
  }
  async function moveSection(index:number,delta:number){
    const target=index+delta
    if(target<0||target>=draft.dashboard.length)return
    const kind=draft.dashboard[index].kind
    const next=[...draft.dashboard]
    ;[next[index],next[target]]=[next[target],next[index]]
    draft={...draft,dashboard:next}
    changed()
    await tick()
    const row=layoutList?.querySelector<HTMLElement>(`[data-layout-kind="${kind}"]`)
    const buttons=[...(row?.querySelectorAll<HTMLButtonElement>('button[data-move]')??[])]
    const preferred=buttons.find(button=>button.dataset.move===(delta<0?'up':'down')&&!button.disabled)
    ;(preferred??buttons.find(button=>!button.disabled)??buttons[0])?.focus()
  }
  function cancelChanges(){
    if(busy||!dirty)return
    cancelConfirm.show()
  }
  function discardChanges(){
    draft=clonePreferenceValues(base.values)
    notice=undefined
    requiresReload=false
    statusMessage='Changes discarded.'
  }
  function requestReset(){
    if(!canReset)return
    if(!dirty&&preferenceValuesEqual(draft,defaultPreferenceValues)){
      statusMessage='Saved preferences already match SMX defaults.'
      return
    }
    resetConfirm.show()
  }
  function stageDefaults(){
    if(!canReset)return
    draft=clonePreferenceValues(defaultPreferenceValues)
    notice=undefined
    requiresReload=false
    statusMessage='SMX defaults staged. Review and choose Save preferences.'
  }
  function requestLocalReset(){
    if(!prefs.verified||busy||!localOverrideActive)return
    overrideConfirm.show()
  }
  function clearLocalOverrides(){
    prefs.clearLocalOverrides()
    statusMessage='Local browser overrides cleared; saved preferences apply in this browser.'
  }
  async function save(){
    if(!canSave)return
    busy=true;busyText='Saving preferences…';statusMessage='';notice=undefined
    const proposed=preferencesSchema.safeParse({version:1,revision:base.revision+1,values:$state.snapshot(draft)})
    if(!proposed.success){
      notice={kind:'error',message:'Correct the highlighted preference values before saving.'}
      busy=false;busyText=''
      return
    }
    try {
      const config=await readRules(controller.signal)
      ruleProfiles=config.profiles;profilesError=''
      if(!config.profiles.some(profile=>profile.id===draft.tagging.profile))
        throw Error('Selected tagging profile is no longer available. Choose an available profile before saving.')
    } catch(error) {
      notice={kind:'error',message:errorMessage(error,'Profiles could not be validated.')}
      statusMessage='Save failed.'
      busy=false;busyText=''
      return
    }
    try {
      const saved=await preferencesState(controller.signal,proposed.data)
      base=clonePreferences(saved)
      draft=clonePreferenceValues(saved.values)
      prefs.applyVerified(saved)
      requiresReload=false
      statusMessage='Preferences saved and verified.'
      notice=undefined
    } catch(error) {
      if(error instanceof PreferencesConflict){
        requiresReload=true
        notice={kind:'conflict',message:error.message+' Your draft was kept; reload the saved values before saving again.'}
        statusMessage='Preferences conflict.'
      } else if(error instanceof PreferencesRetry){
        notice={kind:'partial',message:error.message,retry:true}
        statusMessage='Preferences not saved.'
      } else if(error instanceof PreferencesUnverified){
        requiresReload=true
        notice={kind:'conflict',message:error.message}
        statusMessage='Preferences not verified.'
      } else {
        notice={kind:'error',message:errorMessage(error,'Could not save preferences.')}
        statusMessage='Save failed.'
      }
    } finally {
      busy=false;busyText=''
    }
  }
  async function reloadCurrent(){
    if(busy)return
    busy=true;busyText='Reading saved preferences…';notice=undefined;statusMessage=''
    try {
      const fresh=await preferencesState(controller.signal)
      const keepDraft=dirty
      base=clonePreferences(fresh)
      if(!keepDraft)draft=clonePreferenceValues(fresh.values)
      prefs.applyVerified(fresh)
      requiresReload=false
      statusMessage='Saved preferences reloaded. Review your draft before saving.'
    } catch(error) {
      notice={kind:'error',message:errorMessage(error,'Could not read saved preferences.')}
      statusMessage='Reload failed.'
    } finally {
      busy=false;busyText=''
    }
  }
</script>

<section class="smx-page settings">
  <header class="smx-page-head">
    <div class="title-block">
      <h1 tabindex="-1" bind:this={heading} class="smx-page-title">Settings</h1>
      <small class="smx-meta">Instance-wide SMX preferences · revision {base.revision}</small>
    </div>
    <div class="smx-actions actions">
      <span class="status smx-meta" role="status" aria-live="polite">{liveStatus}</span>
      <button type="button" data-primary disabled={!canSave} onclick={()=>void save()}>Save preferences</button>
      <button type="button" disabled={busy||!prefs.verified||!dirty} onclick={cancelChanges}>Cancel changes</button>
      <button type="button" disabled={!canReset} onclick={requestReset}>Reset SMX defaults</button>
    </div>
  </header>

  {#if !prefs.verified}
    <Notice kind="partial" message="Settings is read-only until a valid preferences read succeeds."/>
  {/if}
  {#if notice}
    <div class="notice-row">
      <Notice kind={notice.kind} message={notice.message} retry={notice.retry?()=>void save():undefined}/>
      {#if requiresReload}<button type="button" disabled={busy} onclick={()=>void reloadCurrent()}>Reload saved preferences</button>{/if}
    </div>
  {/if}
  {#if profilesError}
    <Notice kind="error" message={'Profiles unavailable: '+profilesError} retry={()=>void loadProfiles()}/>
  {:else if !profilesLoading&&!profileKnown}
    <Notice kind="partial" message={`Saved tagging profile “${draft.tagging.profile}” is unavailable. Fresh actions use Quick or the first available profile; choose an available profile before saving.`}/>
  {/if}

  <div class="form">
    <fieldset disabled={!prefs.verified||busy}>
      <section class="smx-section" aria-labelledby="settings-display">
        <h2 id="settings-display" class="smx-section-title">Display</h2>
        <div class="smx-form-row">
          <span class="smx-label">Theme</span>
          <select aria-label="Theme" bind:value={draft.display.theme} onchange={changed}>
            <option value="dark">Graphite</option><option value="light">Light</option>
          </select>
        </div>
        <div class="smx-form-row">
          <span class="smx-label">Density</span>
          <select aria-label="Density" bind:value={draft.display.density} onchange={changed}>
            <option value="compact">Compact</option><option value="comfortable">Comfortable</option>
          </select>
        </div>
        <div class="smx-form-row">
          <span class="smx-label">Desktop navigation</span>
          <div class="control">
            <select aria-label="Desktop navigation" bind:value={draft.display.navigation} onchange={changed}>
              <option value="collapsed">Collapsed</option><option value="expanded">Expanded</option>
            </select>
            {#if prefs.navOverride!==undefined}
              <small class="smx-meta">Local override active: navigation {prefs.navOverride?'expanded':'collapsed'}; saved default is {base.values.display.navigation}.</small>
            {/if}
          </div>
        </div>
        <div class="local-overrides smx-panel">
          <p class="smx-meta"><strong>Local browser overrides</strong> · {localOverrideActive?overrideSummary:'None; saved defaults apply in this browser.'}</p>
          <p class="smx-hint">Desktop navigation expansion and player split can be overridden only in this browser. They are separate from saved SMX preferences.</p>
          {#if !prefs.storageAvailable}<p class="smx-hint">Browser storage is unavailable; local controls apply only in this open session and may not persist after reload.</p>{/if}
          <button type="button" disabled={!prefs.verified||busy||!localOverrideActive} onclick={requestLocalReset}>Use saved layout in this browser</button>
        </div>
      </section>

      <section class="smx-section" aria-labelledby="settings-browsing">
        <h2 id="settings-browsing" class="smx-section-title">Browsing defaults</h2>
        <p class="smx-hint">Apply when a collection opens fresh. Restored history keeps its filters, sort, selection, page and manual Grid/List or size changes.</p>
        {#each browseKinds as kind (kind)}
          <div class="smx-form-row browse-row">
            <span class="smx-label">{browseLabels[kind]}</span>
            <div class="control browse">
              <label class="smx-field"><span class="smx-label">{browseLabels[kind]} default view</span>
                <select aria-label={`${browseLabels[kind]} default view`} bind:value={draft.browse[kind].view} onchange={changed}>
                  <option value="grid">Grid</option><option value="list">List</option>
                </select>
              </label>
              <label class="smx-field"><span class="smx-label">{browseLabels[kind]} default size</span>
                <input aria-label={`${browseLabels[kind]} default size`} type="number"
                  min={browseBounds[kind].min} max={browseBounds[kind].max} step="10"
                  bind:value={draft.browse[kind].size} oninput={changed}/>
              </label>
            </div>
          </div>
        {/each}
      </section>

      <section class="smx-section" aria-labelledby="settings-tagging">
        <h2 id="settings-tagging" class="smx-section-title">Tagging defaults</h2>
        <div class="smx-form-row">
          <span class="smx-label">Mode</span>
          <select aria-label="Mode" bind:value={draft.tagging.mode} onchange={changed}>
            <option value="guided">Guided</option><option value="free-form">Free-form</option>
          </select>
        </div>
        <div class="smx-form-row">
          <span class="smx-label">Profile</span>
          <div class="control">
            <select aria-label="Profile" bind:value={draft.tagging.profile} disabled={profilesLoading} onchange={changed}>
              {#if draft.tagging.profile&&!ruleProfiles.some(profile=>profile.id===draft.tagging.profile)}
                <option value={draft.tagging.profile}>Unavailable · {draft.tagging.profile}</option>
              {/if}
              {#each ruleProfiles as profile (profile.id)}<option value={profile.id}>{profile.label}</option>{/each}
            </select>
            {#if profilesLoading}<small class="smx-meta">Reading profiles…</small>{/if}
          </div>
        </div>
        <div class="smx-form-row">
          <span class="smx-label">Player split</span>
          <div class="control">
            <label class="inline-control"><input aria-label="Player split" type="number" min="35" max="65" step="1"
              bind:value={draft.tagging.playerShare} oninput={changed}/> %</label>
            {#if prefs.splitOverride!==undefined}
              <small class="smx-meta">Local override active: player split {Math.round(prefs.splitOverride)}%; saved default is {base.values.tagging.playerShare}%.</small>
            {/if}
          </div>
        </div>
        <p class="smx-hint">Fresh neutral tagging entries follow this mode and profile. Explicit Guided Tagger and Free-form buttons keep their explicit modes; active queues keep their saved profile.</p>
      </section>

      <section class="smx-section" aria-labelledby="settings-dashboard">
        <h2 id="settings-dashboard" class="smx-section-title">Dashboard layout</h2>
        <p class="smx-hint">Toggle sections and move them in reading order. Hidden sections stay listed here; all hidden gives Dashboard an empty state with a link back to Settings.</p>
        <div class="layout-list" bind:this={layoutList}>
          {#each draft.dashboard as section,index (section.kind)}
            {@const title=dashboardSectionTitle(section.kind)}
            <div class="layout-row" data-layout-kind={section.kind}>
              <label class="layout-check smx-check">
                <input type="checkbox" aria-label={'Show '+title} checked={section.visible}
                  onchange={event=>{updateSection(index,row=>({...row,visible:event.currentTarget.checked}));changed()}}/>
                <span>{title}</span>
              </label>
              <div class="move-actions">
                <button type="button" class="smx-button--compact" data-move="up" aria-label={'Move '+title+' up'} disabled={index===0}
                  onclick={()=>void moveSection(index,-1)}>↑ Move up</button>
                <button type="button" class="smx-button--compact" data-move="down" aria-label={'Move '+title+' down'} disabled={index===draft.dashboard.length-1}
                  onclick={()=>void moveSection(index,1)}>↓ Move down</button>
              </div>
            </div>
          {/each}
        </div>
      </section>
    </fieldset>
  </div>
</section>

<Confirm bind:this={cancelConfirm} title="Discard preference changes?" action="Discard changes" confirm={discardChanges}>
  <p>This discards the draft changes in this Settings form. Saved SMX preferences are not changed.</p>
</Confirm>
<Confirm bind:this={resetConfirm} title="Reset SMX defaults?" action="Stage defaults" confirm={stageDefaults}>
  <p>This stages the built-in SMX defaults as a form draft for this entire instance. Nothing is saved until you choose <strong>Save preferences</strong>.</p>
  <p>Local browser navigation and player split overrides are not cleared.</p>
</Confirm>
<Confirm bind:this={overrideConfirm} title="Use saved layout in this browser?" action="Clear local overrides" confirm={clearLocalOverrides}>
  <p>This clears only the browser-local desktop navigation and player split overrides for this browser. Saved SMX preferences, server values and open drafts are not changed; verified saved defaults apply here again.</p>
</Confirm>

<style>
  .settings {min-width:0}
  .title-block {display:grid;gap:var(--space-1)}
  .actions {justify-content:flex-end}
  .status {max-width:280px;overflow-wrap:anywhere}
  .form {max-width:780px;min-width:0}
  fieldset {margin:0;padding:0;border:0;min-width:0}
  .form section {padding:var(--space-3) 0;border-top:var(--border-width) solid var(--line)}
  .form section:first-child {border-top:0;padding-top:0}
  .form select {width:min(100%,360px)}
  .control {display:grid;gap:6px;min-width:0}
  .control select {width:min(100%,360px)}
  .browse {display:flex;gap:var(--space-3);align-items:end;flex-wrap:wrap}
  .browse select {width:140px}
  .browse input {width:110px}
  .inline-control {display:flex;align-items:center;gap:6px;color:var(--sub)}
  .inline-control input {width:90px}
  .local-overrides {display:grid;gap:var(--space-2);max-width:640px}
  .local-overrides p {margin:0}
  .local-overrides strong {color:var(--ink)}
  .local-overrides button {justify-self:start}
  .layout-list {display:grid;border-top:var(--border-width) solid var(--line)}
  .layout-row {display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);padding:var(--space-2) 0;border-bottom:var(--border-width) solid var(--line);flex-wrap:wrap}
  .layout-check {font-weight:var(--weight-semibold)}
  .layout-check span {overflow-wrap:anywhere}
  .move-actions {display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
  .notice-row {display:flex;align-items:flex-start;gap:var(--space-2);flex-wrap:wrap;max-width:780px}
  .notice-row :global(div) {flex:1 1 300px}
  @media(max-width:700px){
    .actions {justify-content:flex-start}
    .status {max-width:none}
    .browse {align-items:stretch}
  }
</style>
