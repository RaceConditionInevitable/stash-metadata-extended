<script lang="ts">
  import GenderField from "../shared/GenderField.svelte"
  import {tick} from 'svelte'
  import type {EditSession} from '../../adapters/stash/sceneEdit'
  import {answer,progress,selected,toggleOption,
    type Answer,type Profile,type questionnaire} from '../../core/questionnaire'
  import QuestionStrip from './QuestionStrip.svelte'
  import Field from '../shared/Field.svelte'
  import {answerLabel} from '../../core/sceneEdit'
  import {image} from '../taxonomy/catalog'
  import Picture from '../taxonomy/Picture.svelte'
  import Notice from '../shared/Notice.svelte'

  let {session,plan,cursor=$bindable(),profile=$bindable(),guided,review,soundtrack}:{
    session:EditSession,plan:ReturnType<typeof questionnaire>,cursor:string,profile:Profile,
    guided:boolean,review:()=>void,soundtrack?:import("svelte").Snippet
  }=$props()
  const doc=$derived(session.draft)
  const steps=$derived(plan.visible)
  const index=$derived(Math.max(0,steps.findIndex(s=>s.key===cursor)))
  const step=$derived(steps[index])
  const character=$derived(doc.characters.find(c=>c.id===step?.entity.id && step?.id==='character'))
  const appearance=$derived(doc.appearances.find(a=>a.id===step?.entity.id && step?.id==='appearance'))
  const summary=$derived(plan.progress)
  let heading=$state<HTMLHeadingElement>(),error=$state('')
  async function go(i:number,focusHeading=true) {
    cursor=steps[i].key
    error=''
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
  {#each plan.all as item (item.key)}
    {@const total=progress(plan.all.filter(s=>s.entity.type===item.entity.type && s.entity.id===item.entity.id))}
    <button class="jump" disabled={item.hidden} aria-current={item===step?'step':undefined}
      onclick={()=>go(steps.indexOf(item))}>
      <span>{item.label} · {item.id} ({total.reviewed}/{total.total})</span>
      <span>{item.hidden?'Hidden · ':''}{answerLabel(item.answer)}</span>
    </button>
  {/each}
</details>
<h2 tabindex="-1" bind:this={heading}>{step.prompt??step.id}</h2>
<p>Step {index+1} of {steps.length} · {step.label} · {answerLabel(step.answer)}</p>
{#if guided && character}
  <Field label="Character label" bind:value={character.label}/>
  <GenderField label="Character gender" value={character.gender} allowUnknown change={gender=>character.gender=gender||undefined}/>
      <label>Notes<textarea bind:value={character.notes}></textarea></label>
{:else if guided && appearance}
  <Field label="Appearance label" bind:value={appearance.label}/>
{/if}
{#if step.kind==='song-usages'}
  {@render soundtrack?.()}
{:else if step.options.length}
  <div class="tiles">
    {#each step.options as option}
      {@const matches=selected(doc,step,option)}
      {@const name=option.definition.displayName}
      {@const art=session.artwork.get(option.definition.key)}
      <button aria-pressed={!!matches.length} onclick={()=>{
        error=''
        try {toggleOption(doc,step,option,crypto.randomUUID())}
        catch {error='Use Relationships to review this assignment and its timing.'}
      }}>
        <Picture src={art?.native??image(art?.key)} fallback={{kind:'tag',id:art?.id??option.definition.key}}/>
        <strong>{matches.length?'✓ ':''}{name}</strong>
        <small>#{session.mappings.find(m=>m.key===option.definition.key)?.tagId} · {option.signature.id}</small>
      </button>
    {/each}
  </div>
{/if}
{#if step.kind==='tag-selection' && !step.options.length}<Notice kind="empty" message="No selectable tags are currently applicable to this question."/>{/if}
{#if error}<Notice kind="error" message={error}/>{/if}
<div class="line">
  {#if step.kind!=='song-usages'}
  <button aria-pressed={step.answer?.status==='reviewed-unknown'} onclick={()=>mark('reviewed-unknown')}>Unknown</button>
  <button aria-pressed={step.answer?.status==='not-applicable'} onclick={()=>mark('not-applicable')}>N/A</button>
  <button disabled={step.kind==='tag-selection'&&!step.options.length} aria-pressed={step.answer?.status==='answered' && step.answer.explicitNone} onclick={()=>mark('none')}>Explicit none</button>
  {#if step.answer}<button onclick={()=>mark('unreviewed')}>Clear review</button>{/if}
  <button onclick={()=>mark('answered')}>Mark answered</button>
  {/if}
  <button onclick={()=>index+1<steps.length?go(index+1):review()}>Skip</button>
  <button data-primary onclick={()=>index+1<steps.length?go(index+1):review()}>{index+1<steps.length?'Next':'Finish and review'}</button>
</div>
{#if plan.conflicts.length}
  <Notice kind="error" message="Explicit none conflicts with existing selections. Clear the review or correct the selections."/>
{/if}
{#if step.kind==='relationship-editor' && doc.characters.length<2}
  <p>Review the roster first. Pair relationships need two characters.</p>
{/if}
{:else}
  <Notice kind="empty" message="No applicable questions. Choose another profile or review in Free-form."/>
{/if}
<style>
  .line,.jump {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}
  .line {justify-content:space-between}
  .jump {width:100%;text-align:left;justify-content:space-between}
  .jump[aria-current] {border-color:var(--accent)}
  summary {cursor:pointer;padding:8px 0}
  textarea {width:100%}
  select {min-width:0;max-width:100%}
  h2 {scroll-margin-top:calc(var(--bar) + 12px)}
  h2 {margin:16px 0 4px;font-size:18px}
  p,small {color:var(--sub)}
  .tiles {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(104px,100%),1fr));gap:8px;margin:12px 0}
  .tiles button {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding:4px;text-align:left;overflow-wrap:anywhere;height:auto}
  .tiles button[aria-pressed=true] {outline:2px solid var(--accent)}
</style>
