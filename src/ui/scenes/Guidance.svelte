<script lang="ts">
  import {tick} from 'svelte'
  import type {EditSession} from '../../adapters/stash/sceneEdit'
  import {answer,progress,selected,toggleOption,
    type Answer,type Profile,type questionnaire} from '../../core/questionnaire'
  import QuestionStrip from './QuestionStrip.svelte'
  import {answerLabel} from '../../core/sceneEdit'
  import ReferenceTree from '../shared/ReferenceTree.svelte'
  import type {Category} from '../../core/taxonomy'
  import {refKey} from '../../core/relationships'
  import Notice from '../shared/Notice.svelte'

  let {session,plan,cursor=$bindable(),profile=$bindable(),guided,review,soundtrack,categories=[]}:{
    session:EditSession,plan:ReturnType<typeof questionnaire>,cursor:string,profile:Profile,
    guided:boolean,categories?:Category[],review:()=>void,soundtrack?:import("svelte").Snippet<[import("svelte").Snippet]>
  }=$props()
  const doc=$derived(session.draft)
  const steps=$derived(plan.visible)
  const index=$derived(Math.max(0,steps.findIndex(s=>s.key===cursor)))
  const step=$derived(steps[index])
  const summary=$derived(plan.progress)
  const groups=$derived.by(()=>{
    const grouped=new Map<string,typeof plan.all>()
    for(const item of plan.all){const key=refKey(item.entity);const rows=grouped.get(key)??[];rows.push(item);grouped.set(key,rows)}
    return [...grouped.entries()]
  })
  let heading=$state<HTMLHeadingElement>(),error=$state(''),tagChoice=$state('')
  const definitions=$derived.by(()=>{
    const values=new Map<string,(typeof step.options)[number]['definition']>()
    for(const option of step?.options??[])values.set(option.definition.key,option.definition)
    return [...values.values()].map(d=>{const choices=step.options.filter(o=>o.definition.key===d.key);return {...d,displayName:choices.length===1?d.displayName+' · '+choices[0].signature.id:d.displayName}})
  })
  const selectedTags=$derived([...new Set((step?.options??[]).filter(o=>selected(doc,step,o).length).map(o=>o.definition.key))])
  const art=$derived(definitions.map(d=>({key:d.key,native:session.artwork.get(d.key)?.native,artwork:session.artwork.get(d.key)?.key??null})))
  function toggle(option:(typeof step.options)[number]){
    error='';try{toggleOption(doc,step,option,crypto.randomUUID())}catch{error='Use Relationships to review this assignment and its timing.'}
  }
  function pick(key:string){const options=step.options.filter(o=>o.definition.key===key);if(options.length===1)toggle(options[0]);else tagChoice=key}

  async function go(i:number,focusHeading=true) {
    cursor=steps[i].key
    error='';tagChoice=''
    await tick()
    if(focusHeading) heading?.focus()
  }
  function mark(value:Answer) {
    if(step) answer(doc,step,value)
  }
</script>

<div class="line">
  <label>Profile <select aria-label="Profile" bind:value={profile} onchange={()=>cursor=''}>{#each plan.profiles as p}<option value={p.id}>{p.label}</option>{/each}</select></label>
  <span role="status">{summary.reviewed} of {summary.total} reviewed · {summary.percent===null?'N/A':summary.percent+'%'}</span>
</div>
{#if step}
<QuestionStrip {steps} {index} select={i=>go(i,false)}/>
<details>
  <summary>Questions by context</summary>
  {#each groups as [key,items] (key)}
    {@const total=progress(items)}
    <h3 class="context-heading">{items[0].label} · {total.reviewed}/{total.total}</h3>
    {#each items as item (item.key)}
      <button class="jump" disabled={item.hidden} aria-current={item.key===step.key?'step':undefined}
        onclick={()=>go(steps.findIndex(s=>s.key===item.key))}>
        <span>{item.prompt??item.id} · {item.label}</span><span>{item.hidden?'Hidden · ':''}{answerLabel(item.answer)}</span>
      </button>
    {/each}
  {/each}
</details>
<h2 tabindex="-1" bind:this={heading}>{step.prompt??step.id}</h2>
<p class="context">{step.entity.type==='scene'?'Scene':step.label} · {answerLabel(step.answer)}</p>
{#snippet navigation()}
  <div class="navigation"><button onclick={()=>index+1<steps.length?go(index+1):review()}>Skip</button>
  <button data-primary onclick={()=>index+1<steps.length?go(index+1):review()}>{index+1<steps.length?'Next':'Finish and review'}</button></div>
{/snippet}
{#if step.kind!=='song-usages'}
<div class="review-actions">
  <div class="states">
  <button class="review-state unknown" title="Reviewed, but the answer is uncertain." aria-pressed={step.answer?.status==='reviewed-unknown'} onclick={()=>mark('reviewed-unknown')}><span aria-hidden="true">?</span><span>Unknown</span></button>
  <button class="review-state na" title="This question does not apply to the current context." aria-pressed={step.answer?.status==='not-applicable'} onclick={()=>mark('not-applicable')}><span aria-hidden="true">—</span><span>N/A</span></button>
  <button class="review-state none" title="Confirm that none of the applicable choices are present. Existing selections may need correction." disabled={step.kind==='tag-selection'&&!step.options.length} aria-pressed={step.answer?.status==='answered' && step.answer.explicitNone} onclick={()=>mark('none')}><span aria-hidden="true">∅</span><span>Explicit none</span></button>
  <button class="review-state answered" title="Mark the current answer and selections as reviewed." aria-pressed={step.answer?.status==='answered'&&!step.answer.explicitNone} onclick={()=>mark('answered')}><span aria-hidden="true">✓</span><span>Mark answered</span></button>
  {#if step.answer}<button title="Return this question to unreviewed without removing its selections." onclick={()=>mark('unreviewed')}>Clear review</button>{/if}
  </div>
  {@render navigation()}
</div>
{/if}
{#if step.kind==='song-usages'}
  {@render soundtrack?.(navigation)}
{:else if step.options.length}
  {#key step.key}
    <ReferenceTree kind="selection" selected="" change={()=>{}} {categories} {definitions} showKeys={false} {selectedTags} changeTag={pick} artwork={art}/>
  {/key}
  {#if tagChoice}<div class="line">{#each step.options.filter(o=>o.definition.key===tagChoice) as option}<button aria-pressed={!!selected(doc,step,option).length} onclick={()=>toggle(option)}>{option.signature.id}</button>{/each}</div>{/if}
  <div class="selected-tray"><small>Selected in this context · {selectedTags.length}</small>
    {#each step.options.filter(o=>selected(doc,step,o).length) as option}
      <button onclick={()=>toggle(option)} aria-label={'Remove '+option.definition.displayName+' '+option.signature.id}>{option.definition.displayName} · {option.signature.id} ×</button>
    {/each}
  </div>
{/if}
{#if step.kind==='tag-selection' && !step.options.length}<Notice kind="empty" message="No selectable tags are currently applicable to this question."/>{/if}
{#if error}<Notice kind="error" message={error}/>{/if}
{#if plan.conflicts.length}
  <Notice kind="error" message="Explicit none conflicts with existing selections. Clear the review or correct the selections."/>
{/if}
{:else}
  <Notice kind="empty" message="No applicable questions. Choose another profile or review in Free-form."/>
{/if}
<style>
  .line,.jump {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}
  .line {justify-content:space-between;margin:4px 0}
  .review-actions,.states,.navigation{display:flex;gap:4px;flex-wrap:wrap;align-items:center}.review-actions{justify-content:space-between;margin:6px 0}.states button,.navigation button{font-size:12px;padding-inline:7px}.context{font-size:12px;margin:3px 0}
  .states .review-state {display:inline-flex;align-items:center;gap:5px;border-color:var(--state-color);color:var(--state-color);font-weight:500}
  .states .unknown {--state-color:var(--warning)}
  .states .na {--state-color:var(--sub)}
  .states .none {--state-color:var(--accent)}
  .states .answered {--state-color:var(--success)}
  .states .review-state[aria-pressed=true]:enabled {background:color-mix(in srgb,var(--state-color) 19%,var(--panel));color:var(--state-color);border-color:var(--state-color);box-shadow:inset 0 -2px var(--state-color)}
  .states .review-state span:first-child {font-weight:700;font-size:15px;line-height:1}
  .jump {width:100%;text-align:left;justify-content:space-between}
  .jump[aria-current] {border-color:var(--accent)}
  summary {cursor:pointer;padding:4px 0}
  .context-heading{font-size:13px;margin:12px 0 4px;color:var(--sub)}
  select {min-width:0;max-width:100%}
  h2 {scroll-margin-top:calc(var(--bar) + 12px)}
  h2 {margin:8px 0 4px;font-size:18px}
  p,small {color:var(--sub)}
  .selected-tray{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0}.selected-tray small{width:100%}
</style>
