<script lang="ts">
  import {onMount,tick} from 'svelte'
  import {draftSummaries} from '../../adapters/stash/draft'
  import {readRules,ruleLibrary,saveRules,rulesForScene} from '../../adapters/stash/rules'
  import {compatibleQuestions,prompts} from '../../core/questionnaire'
  import {parseRules,isGroundRule,type RuleConfig} from '../../core/rules/config'
  import {questionReferences,type Question} from '../../core/rules/questions'
  import {evaluateRules} from '../../core/rules/evaluate'
  import {sceneReader,title} from '../../adapters/stash/scenes'
  import {beginEdit} from '../../adapters/stash/sceneEdit'
  import {paths} from '../taxonomy/catalog'
  import Review from '../shared/Review.svelte'
  import Notice from '../shared/Notice.svelte'
  import {diagnosticText} from './diagnostics'
  import ProfileDetail from './ProfileDetail.svelte'
  import QuestionDetail from './QuestionDetail.svelte'
  import RuleDetail from './RuleDetail.svelte'
  import {ruleActionSummary,ruleSummary} from './summary'
  import {detailId} from '../../plugin/routes'

  let {hash,guard}:{hash:string,guard:(v:boolean)=>void}=$props()
  let base=$state<RuleConfig>(),draft=$state<RuleConfig>()
  let library=$state<Awaited<ReturnType<typeof ruleLibrary>>>()
  let busy=$state(true),error=$state(''),status=$state(''),reviewing=$state(false)
  let reviewedFingerprint=$state(''), previewFingerprint=$state(''), previewError=$state('')
  const fingerprint=$derived(JSON.stringify(draft))
  const dirty=$derived(!!base&&JSON.stringify(base)!==fingerprint)
  let sceneId=$state(''),preview=$state.raw<ReturnType<typeof evaluateRules>>()
  let sceneSearch=$state(''),sceneChoices=$state<{id:string,title:string}[]>([]),scenePage=$state(1),sceneCount=$state(0),searched=$state(false)
  const root='#rules-profiles'
  const sections=[['profiles','Profiles'],['questions','Questions'],['rules','Rules']] as const
  const parts=$derived(hash.split('/'))
  const section=$derived(parts[1]==='profiles'||parts[1]==='questions'?parts[1]:'rules')
  const routeId=$derived(parts[2]?detailId(hash,root+'/'+section):undefined)
  const rule=$derived(section==='rules'?draft?.rules.find(r=>r.id===routeId):undefined)
  const profile=$derived(section==='profiles'?draft?.profiles.find(p=>p.id===routeId):undefined)
  const question=$derived(section==='questions'?draft?.questions.find(q=>q.id===routeId):undefined)
  let questionSearch=$state(''),contextFilter=$state(''),unused=$state(false)
  let origins=$state<Record<string,string>>({})
  let previewProfile=$state('')
  let heading:HTMLElement
  let lastHash=''
  const listState=new Map<string,{scroll:number,focus:string}>()
  const controller=new AbortController()
  $effect(()=>guard(dirty))
  $effect(()=>{
    const next=hash
    if(lastHash===next)return
    if(lastHash && lastHash.split('/').length<3) listState.set(lastHash,{
      scroll:window.scrollY,focus:document.activeElement?.getAttribute('href')??''
    })
    lastHash=next
    const state=listState.get(next)
    void tick().then(()=>{
      if(lastHash!==next)return
      const link=state?.focus && [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')].find(a=>a.getAttribute('href')===state.focus)
      if(link) link.focus({preventScroll:true})
      else heading?.focus({preventScroll:true})
      if(window.scrollY || state?.scroll) window.scrollTo(0,state?.scroll??0)
    })
  })
  onMount(()=>{void load();return ()=>{controller.abort();guard(false)}})
  async function load(){
    busy=true;error=''
    try {const [config,refs]=await Promise.all([readRules(controller.signal),ruleLibrary(paths,controller.signal)])
      base=config;draft=structuredClone(config);library=refs;origins={}
    } catch(e){error=String(e)} finally{busy=false}
  }
  function validate(){
    if(!base||!draft||!library) throw Error('Configuration unavailable')
    const value=$state.snapshot(draft)
    compatibleQuestions($state.snapshot(base),value)
    parseRules(value,library.definitions,library.categories)
    return value
  }
  function review(){
    error='';status=''
    try{validate();reviewedFingerprint=fingerprint;reviewing=true;window.scrollTo(0,0)}catch(e){error=String(e);window.scrollTo(0,0)}
  }
  async function save(){
    if(!base) return
    busy=true;error=''
    try {
      if(fingerprint!==reviewedFingerprint) throw Error('Configuration changed after review. Go back and review again.')
      const saved=await saveRules($state.snapshot(base),validate(),paths,controller.signal)
      base=saved;draft=structuredClone(saved);reviewing=false;status='Configuration saved · revision '+saved.revision
    }catch(e){error=String(e)}finally{busy=false}
  }
  async function findScenes(page=1){
    busy=true;previewError=''
    try {
      const result=await sceneReader(controller.signal).page({search:sceneSearch,page,limit:8,sort:'Newest ID',tags:[],performers:[]})
      sceneChoices=result.scenes.map(s=>({id:s.id,title:title(s)}))
      sceneCount=result.count;scenePage=page;searched=true
    }catch(e){previewError=String(e)}finally{busy=false}
  }
  const diagnosticKey=$derived([fingerprint,sceneId,previewProfile,rule?.id].join('|'))
  async function testRule(){
    previewError='';preview=undefined;busy=true
    const key=diagnosticKey
    const isolated=previewProfile==='@selected'?rule?.id:undefined
    const profileId=isolated?undefined:previewProfile||undefined
    try {
      const config=validate()
      const row=await sceneReader(controller.signal).detail(sceneId)
      if(!row) throw Error('Scene not found')
      const session=await beginEdit(row,paths,controller.signal)
      preview=evaluateRules(rulesForScene(config,session.mappings),session.draft,session.context,library!.categories,[],profileId,isolated)
      previewFingerprint=key
    }catch(e){previewError=String(e)}finally{busy=false}
  }
  function link(section:string,id:string){return root+'/'+section+'/'+encodeURIComponent(id)}
  function addRule(){
    if(!draft)return
    const id=crypto.randomUUID()
    draft.rules.push({id,label:'New rule',activation:'profile',context:'scene',priority:0,severity:'hard',when:{op:'always'},
      actions:[{type:'showQuestion',questionId:draft.questions.find(q=>q.context==='scene'&&!q.archived)?.id??''}]})
    location.hash=link('rules',id)
  }
  function removeRule(id:string){
    if(!draft)return
    draft.rules=draft.rules.filter(r=>r.id!==id)
    for(const p of draft.profiles) p.ruleIds=p.ruleIds?.filter(key=>key!==id)
    location.hash=root+'/rules'
  }
  function addProfile(){
    if(!draft)return
    const first=draft.questions.find(q=>q.kind==='roster'&&!q.archived)??draft.questions.find(q=>!q.archived)
    if(!first){error='Create an active question before adding a profile.';return}
    const id=crypto.randomUUID()
    draft.profiles.push({id,label:'New profile',questions:[first.id],ruleIds:[]})
    location.hash=link('profiles',id)
  }
  function questionPrompt(q:Question){return q.label??prompts[q.id as keyof typeof prompts]??q.id}
  function addQuestion(source?:Question){
    if(!draft)return
    const id=crypto.randomUUID()
    if(source){
      draft.questions.push({...$state.snapshot(source),id,name:(source.name??questionPrompt(source))+' (copy)',archived:undefined})
      origins[id]=source.id
    }else draft.questions.push({id,label:'',context:'appearance',kind:'tag-selection',tagKeys:[],
      includeDescendants:false,closedWorld:false,defaultVisible:true})
    location.hash=link('questions',id)
  }
  const libraryQuestions=$derived(draft?.questions.flatMap(q=>{
    const refs=questionReferences(draft!,q.id)
    const searchable=[q.name,questionPrompt(q),q.id].join(' ').toLowerCase()
    return searchable.includes(questionSearch.trim().toLowerCase()) && (!contextFilter||q.context===contextFilter) &&
      (!unused||(!refs.profiles.length&&!refs.rules.length))?[{q,refs}]:[]
  })??[])
  const contexts=$derived([...new Set(draft?.questions.map(q=>q.context)??[])].sort())
  function configurationChanges(technical=false){
    if(!base||!draft||!library)return []
    const refs=library
    type RecordValue=RuleConfig['rules'][number]|RuleConfig['profiles'][number]|Question
    function describe(value:RecordValue|undefined,config:RuleConfig,missing:string){
      if(!value)return missing
      if(technical)return JSON.stringify(value)
      if('when' in value) return [value.label??value.id,ruleSummary(value,config,refs),
        isGroundRule(value)?'Ground rule':'Profile rule',value.enabled===false?'Disabled':'Enabled',
        value.context,value.severity,'priority '+value.priority].join(' · ')
      if('questions' in value) return [value.label,value.questions.map((id,i)=>{
        const q=config.questions.find(row=>row.id===id)
        return (i+1)+'. '+(q?.name??(q?questionPrompt(q):id))
      }).join(' / '),'Rules: '+(value.ruleIds?.map(id=>config.rules.find(rule=>rule.id===id)?.label??id).join(', ')||'none')].join(' · ')
      return [value.name,questionPrompt(value),value.context,value.kind,value.archived?'Archived':undefined,
        value.categoryId?refs.categories.find(c=>c.id===value.categoryId)?.label??value.categoryId:undefined,
        ...value.tagKeys.map(key=>refs.definitions.find(d=>d.key===key)?.displayName??key),
        value.defaultVisible?'Visible by default':'Hidden by default',value.closedWorld?'Closed-world None':undefined].filter(Boolean).join(' · ')
    }
    const changes:{label:string,before:string,after:string}[]=[]
    for(const key of ['rules','profiles','questions'] as const) {
      for(const id of new Set([...base[key],...draft[key]].map(v=>v.id))) {
        const before=base[key].find(v=>v.id===id),after=draft[key].find(v=>v.id===id)
        if(JSON.stringify(before)!==JSON.stringify(after)) changes.push({label:key+' · '+(after?.label??before?.label??id),
          before:describe(before,base,'New'),after:describe(after,draft,'Removed')})
      }
    }
    return changes
  }
  function drafts(){try{return draftSummaries()}catch{return []}}
</script>

<section class="configuration">
  <header><h1 bind:this={heading} tabindex="-1">Configuration</h1>
    {#if draft}<small>Revision {base?.revision}{dirty?' · Unsaved changes':''}</small>{/if}
  </header>
  {#if error}<Notice kind="error" message={error}/>{/if}
  {#if status}<Notice kind="success" message={status}/>{/if}
  {#if busy}<Notice kind="loading" message="Working…"/>{/if}
  {#if !draft||!library}
    {#if !busy}<button onclick={load}>Retry</button>{/if}
  {:else}
    {@const config=draft}
    {@const references=library}
    <fieldset disabled={busy}>
      {#if reviewing}
        <section class="review">
          <h2>Review configuration changes</h2>
          <Review changes={configurationChanges()}/>
          <details><summary>Exact configuration changes</summary><Review changes={configurationChanges(true)}/></details>
          <p>Existing answers retain their original question IDs. Paused scene drafts require explicit revision migration.</p>
          <details><summary>Recovery copies in this tab</summary>
            {#each drafts() as copy}<p><strong>Scene #{copy.scene}</strong> · {copy.valid?(base?.profiles.find(p=>p.id===copy.profile)?.label??copy.profile)+' · revision '+copy.revision+' · '+copy.answers+' review states':'Invalid recovery copy'}</p>{:else}<p>None</p>{/each}
          </details>
          <div class="row"><button onclick={()=>reviewing=false}>Back</button><button class="success" onclick={save}>Save configuration</button></div>
        </section>
      {:else}
        <nav aria-label="Configuration sections">
          {#each sections as [id,label]}<a aria-current={section===id?'page':undefined} href={root+'/'+id}>{label}</a>{/each}
        </nav>
        {#if rule}
          {#key rule.id}<RuleDetail {rule} config={draft} {library} unsaved={!base?.rules.some(r=>r.id===rule.id)}>
            {#snippet diagnostics()}
              <div class="diagnostics">
                <p>Run the draft against an existing scene.</p>
                <label>Rule set <select aria-label="Preview rule set" bind:value={previewProfile}>
                  <option value="">Ground rules only (sanity check)</option>
                  {#each config.profiles as p}<option value={p.id}>{p.label} + ground rules</option>{/each}
                  <option value="@selected">Selected rule only (including disabled)</option>
                </select></label>
                <div class="row"><label>Find a scene<input type="search" bind:value={sceneSearch}/></label><button onclick={()=>findScenes()}>Find scenes</button></div>
                {#if searched}<div class="choices">{#each sceneChoices as choice}<button aria-pressed={sceneId===choice.id} onclick={()=>sceneId=choice.id}>{choice.title} <small>#{choice.id}</small></button>{:else}<span>No scenes match.</span>{/each}</div>
                  {#if sceneCount>8}<div class="row"><button disabled={scenePage===1} onclick={()=>findScenes(scenePage-1)}>Previous scenes</button><button disabled={scenePage*8>=sceneCount} onclick={()=>findScenes(scenePage+1)}>Next scenes</button></div>{/if}
                {/if}
                <div class="row"><label>Scene ID<input inputmode="numeric" bind:value={sceneId}/></label><button disabled={!/^[1-9]\d*$/.test(sceneId)} onclick={testRule}>Run preview</button></div>
                {#if previewError}<Notice kind="error" message={previewError}/>{/if}
                {#if preview && previewFingerprint===diagnosticKey}
                  <Notice kind={preview.blocked?'error':'success'} message={preview.blocked?'Hard validation failed':'No blocking diagnostics'}/>
                  {#each preview.decisions as d}
                    <div class="decision"><b>{String(d.truth)}</b> · {config.rules.find(r=>r.id===d.ruleId)?.label??d.ruleId} · {d.entity.type} {d.entity.id}
                      <p>{ruleActionSummary(d.action,config,references)}</p>
                      <small>{preview.applicability.includes(d)?'Applicability applied':preview.validation.includes(d)?'Validation evaluated':
                        preview.proposals.includes(d)?'Proposal previewed':preview.unresolved.includes(d)?'Applicability unresolved':
                          d.truth===false?'Condition did not match':d.truth==='unknown'?'Evidence incomplete':'Action withheld'}</small>
                    </div>
                  {:else}<p>No matching entity contexts.</p>{/each}
                  {#each preview.diagnostics as d}<p class="decision">{diagnosticText(d,config,references.categories)}</p>{/each}
                  {#each preview.evidenceConflicts as d}<p class="decision">Conflicting confirmed and excluded evidence · {d.entity.type} {d.entity.id} · {d.tagKey}</p>{/each}
                {:else if preview}<p>Draft or selection changed. Run preview again.</p>{/if}
              </div>
            {/snippet}
          </RuleDetail>{/key}
        {:else if profile}
          {#key profile.id}<ProfileDetail {profile} config={draft}/>{/key}
        {:else if question}
          {@const activeQuestion=question}
          {#key activeQuestion.id}<QuestionDetail question={activeQuestion} config={draft} {library} saved={base?.questions.some(q=>q.id===activeQuestion.id)??false}
            original={draft.questions.find(q=>q.id===origins[activeQuestion.id])} duplicate={()=>addQuestion(activeQuestion)}/>{/key}
        {:else if routeId!==undefined}
          <Notice kind="missing" message="Configuration record not found."/>
          <a href={root+'/'+section}>Back to collection</a>
        {:else if section==='profiles'}
          <div class="collection"><h2>Profiles <small>{draft.profiles.length}</small></h2><button data-primary onclick={addProfile}>+ Profile</button></div>
          {#each draft.profiles as p}<a class="item" href={link('profiles',p.id)}><strong>{p.label}</strong><small>{p.questions.length} questions · {p.ruleIds?.length??0} profile rules</small></a>{/each}
        {:else if section==='questions'}
          <div class="collection"><h2>Questions <small>{libraryQuestions.length} / {draft.questions.length}</small></h2><button data-primary onclick={()=>addQuestion()}>+ New question</button></div>
          <div class="row toolbar">
            <input aria-label="Search questions" type="search" placeholder="Search questions" bind:value={questionSearch}/>
            <select aria-label="Filter by context" bind:value={contextFilter}><option value="">All contexts</option>{#each contexts as c}<option value={c}>{c.replaceAll('_',' ')}</option>{/each}</select>
            <button aria-pressed={unused} onclick={()=>unused=!unused}>Unused</button>
          </div>
          <div class="question-row tablehead" aria-hidden="true"><span>Question</span><span>Context</span><span>Profiles</span><span>Rules</span><span></span></div>
          {#each libraryQuestions as {q,refs} (q.id)}
            <div class="question-row">
              <div><strong>{q.name??questionPrompt(q)}</strong>{#if q.name}<small>{questionPrompt(q)}</small>{/if}{#if q.archived}<small>Archived</small>{/if}</div>
              <span>{q.context.replaceAll('_',' ')}</span>
              <small><span class="narrow">Profiles · </span>{refs.profiles.length?refs.profiles.length+' · '+refs.profiles.map(p=>p.label).join(', '):refs.rules.length?'—':'Unused'}</small>
              <small><span class="narrow">Rules · </span>{refs.rules.length?refs.rules.length+' · '+refs.rules.map(r=>r.label??r.id).join(', '):'—'}</small>
              <a href={link('questions',q.id)} aria-label={'Edit '+(q.name??questionPrompt(q))}>Edit</a>
            </div>
          {:else}<p>No questions match.</p>{/each}
        {:else}
          <div class="collection"><h2>Rules <small>{draft.rules.length}</small></h2><button data-primary onclick={addRule}>+ Rule</button></div>
          {#each [true,false] as ground}
            <h3>{ground?'Ground rules':'Profile rules'}</h3>
            {#each draft.rules.filter(r=>isGroundRule(r)===ground) as r}
              <a class="item" href={link('rules',r.id)}><strong>{r.label??r.id}</strong>
                <small>{r.context} · {r.severity}{r.enabled===false?' · Disabled':''}
                  {ground?'':' · '+(draft.profiles.filter(p=>p.ruleIds?.includes(r.id)).map(p=>p.label).join(', ')||'Unassigned')}</small>
                <small>{ruleSummary(r,draft,library)}</small>
              </a>
            {:else}<p>No {ground?'ground':'profile'} rules yet.</p>{/each}
          {/each}
        {/if}
        <div class="footer">
          {#if rule}<button type="button" class="remove" onclick={()=>removeRule(rule.id)}>Remove rule</button>{/if}
          <button class="reload" disabled={dirty} onclick={load}>Reload saved</button>
          <button class="danger" disabled={!dirty} onclick={()=>{draft=structuredClone($state.snapshot(base!));origins={};location.hash=root+'/'+section}}>Discard changes</button>
          <button class="success" disabled={!dirty} onclick={review}>Validate and review</button>
        </div>
      {/if}
    </fieldset>
  {/if}
</section>

<style>
  .configuration{padding:16px;min-width:0;overflow-wrap:anywhere}
  .configuration :global(a){color:var(--accent)}
  header,.row,nav,.footer,.collection{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  header,.collection{justify-content:space-between}
  h1,h2{margin:0}h2{font-size:20px}h3{font-size:15px;margin:12px 0 4px}
  nav{margin:12px 0;border-bottom:1px solid var(--line);gap:0}
  nav a{padding:7px 12px;border-bottom:2px solid transparent;text-decoration:none;color:var(--sub)}
  nav a[aria-current]{border-color:var(--accent);color:var(--accent)}
  fieldset{border:0;padding:0;min-width:0;margin:0}
  small,p{color:var(--sub)}
  .item{display:grid;gap:4px;padding:8px 4px;border-bottom:1px solid var(--line);text-decoration:none}
  .item:hover,.question-row:hover{background:var(--panel)}.item strong{color:var(--ink)}
  .question-row{display:grid;grid-template-columns:minmax(0,3fr) repeat(3,minmax(0,1.2fr)) auto;gap:12px;align-items:center;padding:8px 4px;border-bottom:1px solid var(--line);min-height:44px}
  .question-row small{display:block}.tablehead{font-size:12px;color:var(--sub)}
  .narrow{display:none}
  .toolbar{margin:12px 0}.toolbar input{width:min(270px,100%)}
  .footer{justify-content:flex-end;margin-top:16px;padding:8px 0;border-top:1px solid var(--line)}
  .footer button.reload,.footer button.danger,.footer button.success,.review button.success{background:var(--panel)}
  .footer button.remove{margin-right:auto;color:var(--danger);border-color:var(--danger);background:color-mix(in srgb,var(--danger) 14%,var(--panel))}
  .footer button.remove:hover:enabled{color:var(--danger);border-color:var(--danger)}
  .footer button.reload{color:var(--accent);border-color:var(--accent);background:color-mix(in srgb,var(--accent) 13%,var(--panel))}
  .footer button.reload:hover:enabled{color:var(--accent);border-color:var(--accent)}
  .footer button.danger{color:var(--danger);border-color:var(--danger);background:color-mix(in srgb,var(--danger) 14%,var(--panel))}
  .footer button.danger:hover:enabled{color:var(--danger);border-color:var(--danger)}
  .footer button.success,.review button.success{color:var(--success);border-color:var(--success);background:color-mix(in srgb,var(--success) 14%,var(--panel))}
  .footer button.success:hover:enabled,.review button.success:hover:enabled{color:var(--success);border-color:var(--success)}
  .review{max-width:980px}.review details{margin:12px 0}
  .diagnostics label{display:grid;gap:4px;margin:6px 0;height:auto}
  .diagnostics .row{align-items:end;margin:6px 0}.diagnostics .row button{margin-bottom:6px}
  .decision{padding:8px 0;border-top:1px solid var(--line)}
  .decision p{margin:4px 0}
  .choices{display:flex;gap:4px;flex-wrap:wrap}
  @media(max-width:640px){
    .configuration{padding:10px}.tablehead{display:none}
    .question-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:4px 8px}
    .question-row>div{grid-column:span 2}.question-row>a{grid-column:3;grid-row:1}
    .question-row>span{grid-column:1/-1}.narrow{display:inline}
  }
</style>
