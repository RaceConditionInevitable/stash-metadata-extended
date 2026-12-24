<script lang="ts">
  import type {Snippet} from 'svelte'
  import type {ruleLibrary} from '../../adapters/stash/rules'
  import {isGroundRule,type Action,type Expression,type Rule,type RuleConfig,type Scope} from '../../core/rules/config'
  import Workspace from '../shared/Workspace.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Node from './Node.svelte'
  import {ruleSummary} from './summary'

  let {rule,config,library,unsaved,diagnostics}:{rule:Rule,config:RuleConfig,
    library:Awaited<ReturnType<typeof ruleLibrary>>,unsaved:boolean,diagnostics:Snippet}=$props()
  let workspace:Workspace, templateConfirm:Confirm
  let template=$state(''), menu=$state(false)
  let previousCondition=$state<Expression>()
  const scopes:Scope[]=['scene','character','appearance','performer','song_usage','recording']
  const targets=$derived(config.questions.filter(q=>q.context===rule.context&&!q.archived))
  const sceneQuestion=$derived(config.questions.find(q=>q.context==='scene'&&q.kind==='relationship-editor'&&!q.archived)??
    config.questions.find(q=>q.context==='scene'&&!q.archived))
  const initialCondition:Expression={op:'count',entityType:'character',comparison:'lt',value:2}

  function applyTemplate(){
    if(!sceneQuestion || !template) return
    rule.context='scene'
    rule.when=structuredClone(initialCondition)
    rule.actions=[{type:template==='visibility'?'hideQuestion':'require',questionId:sceneQuestion.id}]
    template='';menu=false
  }
  function activate(ground:boolean){
    rule.activation=ground?'ground':'profile'
    if(ground) for(const p of config.profiles) if(p.ruleIds?.includes(rule.id)) p.ruleIds=p.ruleIds.filter(id=>id!==rule.id)
  }
  function toggleProfile(p:RuleConfig['profiles'][number]){
    const ids=p.ruleIds??[]
    p.ruleIds=ids.includes(rule.id)?ids.filter(id=>id!==rule.id):[...ids,rule.id]
  }
  function always(){
    if(rule.when.op!=='always') previousCondition=$state.snapshot(rule.when)
    rule.when={op:'always'}
  }
  function conditional(){
    if(rule.when.op==='always') rule.when=previousCondition??structuredClone(initialCondition)
  }
</script>

<a href="#rules-profiles/rules">← Rules</a>
<div class="workspace">
  <Workspace bind:this={workspace} inspector={diagnostics} inspectorTitle="Evaluator preview">
    {#snippet children()}
      <header><h2>{rule.label??rule.id}</h2><button onclick={()=>workspace.show('Inspector')}>Preview evaluator</button></header>
      <div class="row heading">
        <label>Rule name <input required value={rule.label??rule.id} oninput={e=>rule.label=e.currentTarget.value}/></label>
        <label class="enabled-toggle"><input type="checkbox" checked={rule.enabled!==false} onchange={e=>rule.enabled=e.currentTarget.checked?undefined:false}/> Enabled</label>
        <small>{isGroundRule(rule)?'Ground rule':'Profile rule'}{rule.enabled===false?' · Disabled':''}</small>
        {#if unsaved}<button aria-expanded={menu} onclick={()=>menu=!menu}>Start from template</button>{/if}
      </div>
      {#if menu}
        <div class="row templates">
          <label>Starting rule <select aria-label="Starting rule" bind:value={template}><option value="">Choose template</option><option value="visibility">Conditional visibility</option><option value="require">Require review</option></select></label>
          <button disabled={!template||!sceneQuestion} onclick={()=>templateConfirm.show()}>Use template</button>
        </div>
      {/if}
      <section class="advanced" aria-label="Rule options">
        <div class="options-line">
          <label>Evaluate for <select aria-label="Evaluate for" bind:value={rule.context}>{#each scopes as scope}<option value={scope}>{scope.replaceAll('_',' ')}</option>{/each}</select></label>
          <label>Priority <input type="number" bind:value={rule.priority}/></label>
        </div>
        <div class="options-line">
          <div class="field">
            <span class="field-label">Severity</span>
            <div class="toggle severity-toggle" role="group" aria-label="Severity">
              <button type="button" class="soft" aria-label="Soft" aria-pressed={rule.severity==='soft'} onclick={()=>rule.severity='soft'}>Soft<small aria-hidden="true">hint</small></button>
              <button type="button" class="hard" aria-label="Hard" aria-pressed={rule.severity==='hard'} onclick={()=>rule.severity='hard'}>Hard<small aria-hidden="true">blocks save</small></button>
            </div>
          </div>
          <div class="field activation-field">
            <span class="field-label">Rule activation</span>
            <div class="toggle activation-toggle" role="group" aria-label="Rule activation">
              <button type="button" aria-label="Ground rule" aria-pressed={isGroundRule(rule)} onclick={()=>activate(true)}><strong>Ground rule</strong><small aria-hidden="true">Library-wide</small></button>
              <button type="button" aria-label="Profile rule" aria-pressed={!isGroundRule(rule)} onclick={()=>activate(false)}><strong>Profile rule</strong><small aria-hidden="true">Assigned profiles</small></button>
            </div>
          </div>
        </div>
        {#if !isGroundRule(rule)}<div class="members"><span class="field-label">Assigned profiles</span><div class="row choices">
          {#each config.profiles as p}<button type="button" aria-pressed={p.ruleIds?.includes(rule.id)??false} onclick={()=>toggleProfile(p)}>{p.label}</button>{/each}
        </div></div>{/if}
      </section>
      <section class="block" aria-label="IF condition">
        <div class="row"><h3>IF</h3><span>{rule.context.replaceAll('_',' ')} context</span>
          <div class="toggle mode-toggle" role="group" aria-label="Rule condition">
            <button type="button" aria-pressed={rule.when.op==='always'} onclick={always}>Always</button>
            <button type="button" aria-pressed={rule.when.op!=='always'} onclick={conditional}>Conditional</button>
          </div>
        </div>
        {#if rule.when.op!=='always'}
          <Node embedded value={rule.when} change={v=>rule.when=v as Expression} {config} {...library} scope={rule.context}/>
        {/if}
      </section>
      <section class="block" aria-label="THEN actions">
        <h3>THEN</h3>
        {#each rule.actions as action,i}
          <div class="action"><Node embedded value={action} change={v=>rule.actions[i]=v as Action} {config} {...library} scope={rule.context} action/>
            {#if rule.actions.length>1}<button onclick={()=>rule.actions.splice(i,1)}>Remove action</button>{/if}
          </div>
        {/each}
        <button onclick={()=>rule.actions.push({type:'showQuestion',questionId:targets[0]?.id??''})}>+ Add action</button>
      </section>
      <p class="summary">{ruleSummary(rule,config,library)}</p>
    {/snippet}
  </Workspace>
</div>
<Confirm bind:this={templateConfirm} title="Apply starting rule" action="Apply template" confirm={applyTemplate}>
  <p>This replaces the draft context, condition and actions. Activation, memberships and other settings are retained.</p>
</Confirm>

<style>
  .workspace{--workspace-width:380px}
  header,.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  header{justify-content:space-between;margin:12px 0}
  h2{margin:0;font-size:20px}h3{margin:0;font-size:15px;color:var(--accent)}
  label,.field{display:grid;gap:4px}small,.block span,.field-label{color:var(--sub)}
  .heading label:first-child{flex:1;min-width:min(100%,240px);max-width:620px}
  .heading small{margin-right:auto}.templates{margin-top:8px}
  .enabled-toggle{display:flex;align-items:center;gap:6px;min-height:var(--control);padding:0 10px;border:1px solid var(--edge);
    border-radius:var(--radius);background:var(--panel);white-space:nowrap;cursor:pointer;user-select:none}
  .enabled-toggle input{min-height:0;margin:0;accent-color:var(--accent)}
  .enabled-toggle:hover{border-color:var(--accent)}
  .enabled-toggle:has(input:checked){border-color:var(--accent);background:var(--active);color:var(--accent)}
  .advanced{border:1px solid var(--line);background:var(--panel);padding:10px;margin:10px 0 12px;max-width:900px}
  .options-line{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:end;margin-top:10px}
  .options-line:first-child{margin-top:0}
  .toggle{display:inline-grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:2px;padding:2px;border:1px solid var(--edge);background:var(--raised);min-width:0}
  .toggle button{border:1px solid transparent;background:transparent;color:var(--sub);min-height:28px;padding:2px 8px;
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.1}
  .toggle button small{font-size:10px;color:inherit;opacity:.75}
  .severity-toggle{width:100%}
  .toggle.severity-toggle button.soft[aria-pressed=true]{color:var(--warning);border-color:var(--warning);
    background:color-mix(in srgb,var(--warning) 18%,var(--panel))}
  .toggle.severity-toggle button.hard[aria-pressed=true]{color:var(--danger);border-color:var(--danger);
    background:color-mix(in srgb,var(--danger) 18%,var(--panel))}
  .activation-field{min-width:0}
  .activation-toggle{width:100%;border-color:var(--accent);background:var(--panel)}
  .toggle.activation-toggle button{min-height:40px;padding:4px 10px}
  .activation-toggle button strong{font-size:12px;font-weight:600}
  .advanced .toggle.activation-toggle button[aria-pressed=true]:enabled{background:var(--accent);color:var(--bg);border-color:var(--accent)}
  .advanced .toggle.activation-toggle button[aria-pressed=true]:enabled small{opacity:.85}
  .members{margin-top:10px}.members .choices{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}
  .block{border-left:3px solid var(--accent);margin-top:12px;padding:8px 10px;background:var(--panel)}
  .mode-toggle{margin-left:auto;border-color:var(--line);background:var(--panel);min-width:150px}
  .toggle.mode-toggle button{min-height:26px;padding:2px 8px;font-size:12px}
  .block .toggle.mode-toggle button[aria-pressed=true]:enabled{background:var(--active);color:var(--accent);border-color:var(--accent)}
  .action{border-top:1px solid var(--line);margin:8px 0;padding-top:4px}
  .summary{background:var(--active);border-left:2px solid var(--accent);padding:8px 10px;margin:12px 0}
  @media(max-width:620px){
    .options-line{grid-template-columns:minmax(0,1fr)}
    .mode-toggle{width:100%;margin-left:0}
  }
</style>
