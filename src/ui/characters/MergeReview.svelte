<script lang="ts">
  import {onMount} from 'svelte'
  import {mergeOccurrences,type ReviewChoice} from '../../core/characterMerge'
  import {characterName,type CharacterProfile} from '../../core/identity'
  import type {Context,Scene} from '../../core/model'
  import {answerLabel} from '../../core/sceneEdit'
  import {validateDomain} from '../../core/validate'
  import Notice from '../shared/Notice.svelte'
  let {doc,context,people,source,destination,stage,cancel}:{
    doc:Scene,context:Context,people:readonly CharacterProfile[],source:string,destination:string,
    stage:(scene:Scene,hasFactIssues:boolean)=>void,cancel:()=>void
  }=$props()
  let choices=$state<Record<string,ReviewChoice>>({})
  let heading:HTMLElement
  const result=$derived(mergeOccurrences($state.snapshot(doc),source,destination,$state.snapshot(choices)))
  const validation=$derived(validateDomain(result.scene,{...context,performerIds:[...new Set([...context.performerIds,...people.map(p=>p.id)])]}))
  const facts=$derived(validation.ok?[]:validation.issues.filter(issue=>issue.path[1]==='assignments'))
  const title=(id:string)=>{const character=doc.characters.find(c=>c.id===id);return character?characterName(character,people)+' #'+id.slice(0,8):id}
  onMount(()=>heading.focus())
</script>
<section aria-label="Review occurrence merge">
  <h3 tabindex="-1" bind:this={heading}>Review occurrence merge</h3>
  <p>Move {title(source)} into {title(destination)}. The destination keeps its occurrence ID.</p>
  <p>Moving {result.appearances.length} {result.appearances.length===1?'appearance':'appearances'} preserves IDs and timing. Affected assignments: {result.affected.length}. The surviving occurrence retains local notes, labels and frame references.</p>
  {#each result.conflicts as conflict,index (conflict.key)}
    <fieldset>
      <legend>{conflict.source.questionId} · Conflicting review answers</legend>
      <label><input type="radio" name={'merge-review-'+index} checked={choices[conflict.key]==='source'} onchange={()=>choices[conflict.key]='source'}/>
        Keep source answer · {answerLabel(conflict.source)}</label>
      <label><input type="radio" name={'merge-review-'+index} checked={choices[conflict.key]==='destination'} onchange={()=>choices[conflict.key]='destination'}/>
        Keep destination answer · {answerLabel(conflict.destination)}</label>
      <label><input type="radio" name={'merge-review-'+index} checked={choices[conflict.key]==='clear'} onchange={()=>choices[conflict.key]='clear'}/>
        Clear this review to resolve it in the scene</label>
    </fieldset>
  {/each}
  {#if facts.length}
    <Notice kind="conflict" message="These assignments need correction before the scene can be saved. All are kept in the draft when you stage the merge."/>
    <ul>{#each facts as issue}
      <li>Assignment #{result.scene.assignments[Number(issue.path[2])]?.id} · {issue.path.slice(4).join(' · ')} · {issue.code}</li>
    {/each}</ul>
  {/if}
  <button onclick={cancel}>Cancel merge</button>
  <button data-primary disabled={result.conflicts.some(conflict=>!choices[conflict.key])}
    onclick={()=>stage(result.scene,!!facts.length)}>Stage occurrence merge</button>
</section>
<style>
  fieldset{margin:8px 0;border:1px solid var(--line)}
  label{display:flex;align-items:center;gap:8px;min-height:var(--control)}
  input{min-height:0;margin:0;flex:none}
  section{margin:8px 0}
  p,li{color:var(--sub)}
</style>
