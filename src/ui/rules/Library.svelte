<script lang="ts">
  import {onMount} from 'svelte'
  import {draftSummaries} from '../../adapters/stash/draft'
  import {readRules,ruleLibrary,saveRules,rulesForScene} from '../../adapters/stash/rules'
  import {compatibleQuestions,prompts} from '../../core/questionnaire'
  import {parseRules,isGroundRule,type Rule,type RuleConfig,type Expression,type Action} from '../../core/rules/config'
  import {evaluateRules} from '../../core/rules/evaluate'
  import {sceneReader,title} from '../../adapters/stash/scenes'
  import {beginEdit} from '../../adapters/stash/sceneEdit'
  import {paths} from '../taxonomy/catalog'
  import Review from '../shared/Review.svelte'
  import Notice from '../shared/Notice.svelte'
  import Node from './Node.svelte'
  import {diagnosticText} from './diagnostics'
  import CategoryPicker from './CategoryPicker.svelte'
  let {hash,guard}:{hash:string,guard:(v:boolean)=>void}=$props()
  let base=$state<RuleConfig>(),draft=$state<RuleConfig>()
  let library=$state<Awaited<ReturnType<typeof ruleLibrary>>>()
  let busy=$state(true),error=$state(''),status=$state(''),reviewing=$state(false)
  let reviewedFingerprint=$state('')
  let previewFingerprint=$state('')
  const fingerprint=$derived(JSON.stringify(draft))
  let sceneId=$state(''),preview=$state<ReturnType<typeof evaluateRules>>()
  let questionName=$state(''),questionScope=$state<'scene'|'character'|'appearance'|'performer'>('scene')
  let questionTags=$state<string[]>([]),questionCategory=$state(''),descendants=$state(false),closed=$state(false),visibleByDefault=$state(true)
  let sceneSearch=$state(''),sceneChoices=$state<{id:string,title:string}[]>([]),scenePage=$state(1),sceneCount=$state(0),searched=$state(false)
  const parts=$derived(hash.split('/'))
  const profilesView=$derived(parts[1]==='profiles')
  let previewProfile=$state('')
  const rule=$derived(draft?.rules.find(r=>r.id===parts[2]&&parts[1]==='rules'))
  const profile=$derived(draft?.profiles.find(p=>p.id===parts[2]&&parts[1]==='profiles'))
  const dirty=$derived(!!base&&JSON.stringify(base)!==JSON.stringify(draft))
  const controller=new AbortController()
  $effect(()=>guard(dirty))
  $effect(()=>{
    if(!dirty) return
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  })
  onMount(()=>{void load();return ()=>{controller.abort();guard(false)}})
  async function load(){
    busy=true;error=''
    try {const [config,refs]=await Promise.all([readRules(controller.signal),ruleLibrary(paths,controller.signal)])
      base=config;draft=structuredClone(config);library=refs
    } catch(e){error=String(e)} finally{busy=false}
  }
  function validate(){
    if(!base||!draft||!library) throw Error('Configuration unavailable')
    const value=$state.snapshot(draft)
    compatibleQuestions($state.snapshot(base),value)
    parseRules(value,library.definitions,library.categories)
    return value
  }
  function review(){error='';status='';try{validate();reviewedFingerprint=fingerprint;reviewing=true}catch(e){error=String(e)}}
  async function save(){
    if(!base) return
    busy=true;error=''
    try {if(fingerprint!==reviewedFingerprint) throw Error('Configuration changed after review. Go back and review again.')
      const saved=await saveRules($state.snapshot(base),validate(),paths,controller.signal)
      base=saved;draft=structuredClone(saved);reviewing=false;status='Configuration saved · revision '+saved.revision
    }catch(e){error=String(e)}finally{busy=false}
  }
  async function findScenes(page=1){
    busy=true;error=''
    try {
      const result=await sceneReader(controller.signal).page({search:sceneSearch,page,limit:8,sort:'Newest ID',tags:[],performers:[]})
      sceneChoices=result.scenes.map(s=>({id:s.id,title:title(s)}))
      sceneCount=result.count;scenePage=page;searched=true
    }catch(e){error=String(e)}finally{busy=false}
  }
  async function testRule(){
    error='';preview=undefined;busy=true
    try {
      const config=validate()
      const row=await sceneReader(controller.signal).detail(sceneId)
      if(!row) throw Error('Scene not found')
      const session=await beginEdit(row,paths,controller.signal)
      previewFingerprint=fingerprint+'|'+sceneId+'|'+previewProfile
      preview=evaluateRules(rulesForScene(config,session.mappings),session.draft,session.context,library!.categories,[],previewProfile||undefined)
    }catch(e){error=String(e)}finally{busy=false}
  }
  function addRule(){
    if(!draft)return
    const id=crypto.randomUUID()
    draft.rules.push({id,label:'New rule',activation:'profile',context:'scene',priority:0,severity:'soft',when:{op:'always'},actions:[{type:'showQuestion',questionId:'roster'}]})
    location.hash='#rules-profiles/rules/'+id
  }
  function setActivation(rule:Rule,activation:'ground'|'profile'){
    rule.activation=activation
    if(activation==='ground') for(const p of draft!.profiles) p.ruleIds=p.ruleIds?.filter(id=>id!==rule.id)
  }
  function removeRule(id:string){
    if(!draft)return
    draft.rules=draft.rules.filter(r=>r.id!==id)
    for(const p of draft.profiles) p.ruleIds=p.ruleIds?.filter(key=>key!==id)
    location.hash='#rules-profiles/rules'
  }
  function toggleRule(profile:RuleConfig['profiles'][number],id:string){
    const members=profile.ruleIds??[]
    profile.ruleIds=members.includes(id)?members.filter(key=>key!==id):[...members,id]
  }
  function addProfile(){
    if(!draft)return
    const id=crypto.randomUUID()
    draft.profiles.push({id,label:'New profile',questions:['roster'],ruleIds:[]})
    location.hash='#rules-profiles/profiles/'+id
  }
  function move(i:number,delta:number){
    if(!profile)return
    const items=profile.questions
    const [item]=items.splice(i,1)
    items.splice(i+delta,0,item)
  }
  function questionLabel(q:RuleConfig['questions'][number]|undefined,id:string){
    return q?.label??prompts[id as keyof typeof prompts]??id
  }
  function addQuestion(){
    if(!draft||!profile||!questionName.trim())return
    const id=crypto.randomUUID()
    draft.questions.push({id,label:questionName.trim(),context:questionScope,kind:'tag-selection',tagKeys:[...questionTags],
      categoryId:questionCategory||undefined,includeDescendants:descendants&&!!questionCategory,closedWorld:closed,defaultVisible:visibleByDefault})
    profile.questions.push(id);questionName='';questionTags=[];questionCategory='';descendants=false;closed=false;visibleByDefault=true
  }
  function configurationChanges(){
    if(!base||!draft)return []
    const changes:{label:string,before:string,after:string}[]=[]
    for(const key of ['rules','profiles','questions'] as const) {
      for(const id of new Set([...base[key],...draft[key]].map(v=>v.id))) {
        const before=base[key].find(v=>v.id===id),after=draft[key].find(v=>v.id===id)
        if(JSON.stringify(before)!==JSON.stringify(after)) changes.push({label:key+' · '+(after?.label??before?.label??id),before:before?JSON.stringify(before):'New',after:after?JSON.stringify(after):'Removed'})
      }
    }
    return changes
  }
  function drafts(){
    try{return draftSummaries()}
    catch{return []}
  }
</script>
<section>
  <header><div><h1 tabindex="-1">Rules &amp; Profiles</h1><p>Configure when questions appear and what guided tagging asks.</p></div>
    {#if draft}<span>Revision {base?.revision}{dirty?' · Unsaved changes':''}</span>{/if}</header>
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if status}<Notice kind="success" message={status}/>{/if}
  {#if busy}<Notice kind="loading" message="Working…"/>{/if}
  {#if !draft||!library}
    {#if !busy}<button onclick={load}>Retry</button>{/if}
  {:else}
    <fieldset disabled={busy}>
      {#if !reviewing}<nav aria-label="Configuration sections"><div class="section-tabs"><a aria-current={!profilesView?'page':undefined} href="#rules-profiles/rules">Rules</a><a aria-current={profilesView?'page':undefined} href="#rules-profiles/profiles">Profiles</a></div>
        {#if profilesView}<button data-primary onclick={addProfile}>+ Profile</button>{:else}<button data-primary onclick={addRule}>+ Rule</button>{/if}</nav>{/if}
      {#if !reviewing}
      {#if rule}
        <h2>Rule editor</h2>
        <div class="activation"><strong>Rule activation</strong><div class="activation-options">
          <button aria-pressed={isGroundRule(rule)} onclick={()=>setActivation(rule,'ground')}><strong>Ground rule</strong><small>Always active across the library, including sanity checks.</small></button>
          <button aria-pressed={!isGroundRule(rule)} onclick={()=>setActivation(rule,'profile')}><strong>Profile rule</strong><small>Active only in profiles that include it.</small></button>
        </div></div>
        {#if !isGroundRule(rule)}<div class="members"><strong>Assigned profiles</strong><div class="choices">{#each draft.profiles as p}<button aria-pressed={p.ruleIds?.includes(rule.id)??false} onclick={()=>toggleRule(p,rule.id)}>{p.label}</button>{/each}</div></div>{/if}
        <label>Rule name<input value={rule.label??rule.id} oninput={e=>rule.label=e.currentTarget.value}/></label>
        <div class="settings">
          <label>Evaluate for<select aria-label="Evaluate for" bind:value={rule.context}>{#each ['scene','character','appearance','performer'] as scope}<option value={scope}>{scope}</option>{/each}</select></label>
          <div><strong>Severity</strong><div class="row"><button aria-pressed={rule.severity==='soft'} onclick={()=>rule.severity='soft'}>Soft · hint</button><button aria-pressed={rule.severity==='hard'} onclick={()=>rule.severity='hard'}>Hard · blocks save</button></div></div>
          <label>Priority<input type="number" bind:value={rule.priority}/></label>
        </div>
        <div class="activation"><strong>When to apply</strong><div class="activation-options">
          <button aria-pressed={rule.when.op==='always'} onclick={()=>rule.when={op:'always'}}><strong>Always</strong><small>Apply to every matching entity.</small></button>
          <button aria-pressed={rule.when.op!=='always'} onclick={()=>{if(rule.when.op==='always') rule.when={op:'count',entityType:'character',comparison:'gte',value:1}}}><strong>Conditional</strong><small>Apply only when an IF condition matches.</small></button>
        </div></div>
        {#if rule.when.op!=='always'}
          <h3>IF · Condition</h3>
          <Node value={rule.when} change={v=>rule.when=v as Expression} config={draft} definitions={library.definitions} categories={library.categories} artwork={library.artwork} scope={rule.context}/>
        {/if}
        <h3>{rule.when.op==='always'?'Actions':'THEN · Actions'}</h3>
        {#each rule.actions as action,i}
          <div class="action"><Node value={action} change={v=>rule.actions[i]=v as Action} config={draft} definitions={library.definitions} categories={library.categories} artwork={library.artwork} scope={rule.context} conditional={rule.when.op!=='always'} action/>
            <button disabled={rule.actions.length===1} onclick={()=>rule.actions.splice(i,1)}>Remove action</button></div>
        {/each}
        <button onclick={()=>rule.actions.push({type:'showQuestion',questionId:'roster'})}>+ Add action</button>
        <button onclick={()=>removeRule(rule.id)}>Remove rule</button>
      {:else if profile}
        <h2>Profile editor</h2>
        <label>Profile name<input bind:value={profile.label}/></label>
        <div class="members"><h3>Active rules</h3>
          <div class="ground-list"><strong>Ground rules · always active</strong>
            {#each draft.rules.filter(isGroundRule) as r}<a href={'#rules-profiles/rules/'+r.id}>{r.label??r.id}</a>{:else}<small>No ground rules yet.</small>{/each}
          </div>
          <strong>Profile rules · select to include</strong>
          <div class="choices">{#each draft.rules.filter(r=>!isGroundRule(r)) as r}
            <button aria-pressed={profile.ruleIds?.includes(r.id)??false} onclick={()=>toggleRule(profile,r.id)}>{profile.ruleIds?.includes(r.id)?'✓ ':''}{r.label??r.id}</button>
          {:else}<small>No profile rules yet. Create one in Rules.</small>{/each}</div>
        </div>
        <h3>Question sequence</h3>
        <ol>
          {#each profile.questions as id,i (id)}
            {@const q=draft.questions.find(q=>q.id===id)}
            <li><span class="order">{i+1}</span><div><strong>{questionLabel(q,id)}</strong><small>{q?.context} · {q?.kind}</small>{#if q}<details><summary>Question details</summary><label>Question text<input value={questionLabel(q,id)} oninput={e=>q.label=e.currentTarget.value}/></label><small>Stable ID · {q.id}</small><p>{q.categoryId?library.categories.find(c=>c.id===q.categoryId)?.label??q.categoryId: q.kind==='song-usages'?'Song and recording selection, usage timing and tags':q.tagKeys.length?'Individual tags':'All compatible tags'}</p><small>{q.tagKeys.map(key=>library?.definitions.find(d=>d.key===key)?.displayName??key).join(', ')}</small><p>To change scope or selection semantics, create a replacement question so existing answers retain their meaning.</p></details>{/if}</div>
              <div class="row"><button aria-label={'Move '+questionLabel(q,id)+' up'} disabled={i===0} onclick={()=>move(i,-1)}>↑</button>
              <button aria-label={'Move '+questionLabel(q,id)+' down'} disabled={i===profile.questions.length-1} onclick={()=>move(i,1)}>↓</button>
              <button disabled={profile.questions.length===1} onclick={()=>profile.questions.splice(i,1)}>Remove</button></div></li>
          {/each}
        </ol>
        <h3>Add existing question</h3>
        <div class="choices">{#each draft.questions.filter(q=>!q.archived&&!profile.questions.includes(q.id)) as q}
          <button onclick={()=>profile.questions.push(q.id)}>+ {questionLabel(q,q.id)} <small>{q.context}</small></button>
        {:else}<p>All questions are in this profile.</p>{/each}</div>
        <details><summary>Create a tag-selection question</summary>
          <label>Question text<input bind:value={questionName}/></label>
          <strong>Ask once per</strong>
          <div class="row">{#each ['scene','character','appearance','performer'] as scope}
            <button aria-pressed={questionScope===scope} onclick={()=>questionScope=scope as typeof questionScope}>{scope}</button>{/each}</div>
          <CategoryPicker categories={library.categories} definitions={library.definitions} artwork={library.artwork}
            scope={questionScope} bind:category={questionCategory} bind:tags={questionTags} bind:descendants/>
          <label><input type="checkbox" bind:checked={visibleByDefault}/> Visible by default (rules can show or hide this question)</label>
          <label><input type="checkbox" bind:checked={closed}/> Closed-world inference for blanket None answers</label>
          <button disabled={!questionName.trim()||(!questionCategory&&!questionTags.length)} onclick={addQuestion}>Add question to profile</button>
        </details>
      {:else if profilesView}
        <h2>Profiles</h2>
        {#each draft.profiles as p}<a class="item" href={'#rules-profiles/profiles/'+p.id}><strong>{p.label}</strong><small>{p.questions.length} questions · {p.ruleIds?.length??0} profile rules</small></a>{/each}
        <h3>Unused questions</h3><p>Archive unused questions to repair missing references while retaining previous answers. Remove the question from profiles and rules first.</p>
        {#each draft.questions.filter(q=>!draft?.profiles.some(p=>p.questions.includes(q.id))) as q}<div class="item"><strong>{questionLabel(q,q.id)}</strong><small>{q.context} · {q.archived?'Archived':'Available'}</small><button onclick={()=>q.archived=!q.archived}>{q.archived?'Restore question':'Archive question'}</button></div>{:else}<p>All questions belong to a profile.</p>{/each}
      {:else}
        <h2>Ground rules</h2><p>Always active, regardless of which profile is selected.</p>
        {#each draft.rules.filter(isGroundRule) as r}<a class="item ground" href={'#rules-profiles/rules/'+r.id}><strong>{r.label??r.id}</strong><small>{r.context} · {r.severity} · {r.when.op} → {r.actions.map(a=>a.type).join(', ')}</small></a>{:else}<p>No ground rules yet.</p>{/each}
        <h2 class="profile-heading">Profile rules</h2><p>Assigned to one or more tagging profiles.</p>
        {#each draft.rules.filter(r=>!isGroundRule(r)) as r}<a class="item profile-rule" href={'#rules-profiles/rules/'+r.id}><strong>{r.label??r.id}</strong><small>{r.context} · {r.severity} · {draft.profiles.filter(p=>p.ruleIds?.includes(r.id)).map(p=>p.label).join(', ')||'Unassigned'}</small></a>{:else}<p>No profile rules yet.</p>{/each}
      {/if}
      <aside><h2>Diagnostic preview</h2><p>Evaluate the draft against an existing scene without saving scene metadata.</p>
        <label>Rule set<select aria-label="Preview rule set" bind:value={previewProfile}><option value="">Ground rules only (sanity check)</option>{#each draft.profiles as p}<option value={p.id}>{p.label} + ground rules</option>{/each}</select></label>
        <div class="row"><label>Find a scene<input type="search" bind:value={sceneSearch}/></label><button onclick={()=>findScenes()}>Find scenes</button></div>
        {#if searched}<div class="choices">{#each sceneChoices as choice}<button aria-pressed={sceneId===choice.id} onclick={()=>sceneId=choice.id}>{choice.title}<small>#{choice.id}</small></button>{:else}<span>No scenes match.</span>{/each}</div>
          {#if sceneCount>8}<div class="row"><button disabled={scenePage===1} onclick={()=>findScenes(scenePage-1)}>Previous scenes</button><button disabled={scenePage*8>=sceneCount} onclick={()=>findScenes(scenePage+1)}>Next scenes</button></div>{/if}
        {/if}
        <div class="row"><label>Scene ID<input inputmode="numeric" bind:value={sceneId}/></label><button disabled={!/^[1-9]\d*$/.test(sceneId)} onclick={testRule}>Run preview</button></div>
        {#if preview && previewFingerprint===fingerprint+'|'+sceneId+'|'+previewProfile}
          <Notice kind={preview.blocked?'error':'success'} message={preview.blocked?'Hard validation failed':'No blocking diagnostics'}/>
          {#each preview.decisions as d}<p><b>{String(d.truth)}</b> · {draft.rules.find(r=>r.id===d.ruleId)?.label??d.ruleId} · {d.entity.type} {d.entity.id} → {d.action.type}</p>{:else}<p>No matching entity contexts.</p>{/each}
          {#each preview.diagnostics as d}<p>{diagnosticText(d,draft,library.categories)}</p>{/each}
        {/if}
      </aside>{/if}
      {#if reviewing}
        <aside><h2>Review configuration changes</h2><p>{base?.rules.length} → {draft.rules.length} rules · {base?.profiles.length} → {draft.profiles.length} profiles · {base?.questions.length} → {draft.questions.length} questions</p>
          <Review changes={configurationChanges()}/>
          <p>Existing question references are preserved. Paused drafts must explicitly migrate to the new revision.</p>
          <h3>Recovery copies in this tab</h3>
          {#each drafts() as copy}<div class="item"><strong>Scene #{copy.scene}</strong>{#if copy.valid}<small>{base?.profiles.find(p=>p.id===copy.profile)?.label??copy.profile} · revision {copy.revision} · {copy.answers} review states</small><span>Resume with explicit migration after saving.</span>{:else}<span>Invalid recovery copy. Export before editing the scene.</span>{/if}</div>{:else}<p>None</p>{/each}
          <button onclick={()=>reviewing=false}>Back</button> <button data-primary onclick={save}>Save configuration</button></aside>
      {:else}<div class="footer"><button disabled={dirty} onclick={load}>Reload saved</button><button disabled={!dirty} onclick={()=>{draft=structuredClone($state.snapshot(base!));location.hash='#rules-profiles'}}>Discard changes</button><button data-primary disabled={!dirty} onclick={review}>Validate and review</button></div>{/if}
    </fieldset>
  {/if}
</section>
<style>
  section{max-width:1080px;margin:0 auto;padding:16px;overflow-wrap:anywhere}
  header,.row,nav,.footer{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  header{justify-content:space-between} header p,small,p{color:var(--sub)}
  nav{margin:12px 0;padding:8px 0;border-bottom:1px solid var(--line)}
  nav{justify-content:space-between} a{color:var(--accent)}
  .section-tabs{display:flex;gap:4px}.section-tabs a{padding:8px 16px;text-decoration:none;border-bottom:3px solid transparent;font-weight:600}.section-tabs a[aria-current]{border-color:var(--accent);background:var(--active)}
  .activation,.members{margin:12px 0;padding:12px;border:1px solid var(--line);background:var(--panel)}
  .activation-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:8px;margin-top:8px}
  .activation-options button{text-align:left;display:grid;gap:4px;padding:12px}.activation-options small{color:var(--sub)}
  .ground-list{display:grid;gap:4px;border-left:3px solid var(--warning);padding:8px;margin-bottom:12px;background:var(--raised)}
  .members .choices{margin-top:8px}.item.ground{border-left:3px solid var(--warning)}.item.profile-rule{border-left:3px solid var(--accent)}.profile-heading{margin-top:24px}
  fieldset{border:0;padding:0;min-width:0;margin:0}
  .settings{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:16px}
  .item{display:grid;padding:12px;border-bottom:1px solid var(--line);background:var(--panel);text-decoration:none;margin-top:8px}
  .item small,li small{display:block;color:var(--sub)}
  h3{margin:20px 0 8px;font-size:15px}
  label{display:grid;gap:4px;margin:8px 0;color:var(--sub)}
  label:has(input[type=checkbox]){display:flex;align-items:center}
  .action{margin-bottom:8px;display:grid;gap:4px}.action>button{justify-self:end}
  ol{padding:0;list-style:none}li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:start;gap:8px;padding:8px;background:var(--panel);border-bottom:1px solid var(--line)}
  .order{color:var(--sub);font-weight:600;padding:3px 4px}
  li details{margin:4px 0 0;padding:0;border:0;background:none}li summary{font-weight:400;color:var(--sub)}
  li .row{justify-content:flex-end}
  .choices{display:flex;gap:8px;flex-wrap:wrap}.choices button{text-align:left}.choices small{display:block}
  details,aside{margin-top:20px;padding:12px;background:var(--raised);border:1px solid var(--line)}
  summary{cursor:pointer;font-weight:600}
  .footer{justify-content:flex-end;position:sticky;bottom:0;background:var(--bg);padding:12px 0}
  @media(max-width:700px){li{grid-template-columns:24px minmax(0,1fr)}li .row{grid-column:2;justify-content:flex-start}}
</style>
