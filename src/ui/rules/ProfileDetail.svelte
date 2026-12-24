<script lang="ts">
  import {tick} from 'svelte'
  import type {RuleConfig} from '../../core/rules/config'
  import {isGroundRule} from '../../core/rules/config'
  import {questionReferences,type Question} from '../../core/rules/questions'
  import {prompts} from '../../core/questionnaire'
  import Confirm from '../shared/Confirm.svelte'

  let {profile,config}:{profile:RuleConfig['profiles'][number],config:RuleConfig}=$props()
  let picker:Confirm, list:HTMLOListElement
  let query=$state(''), choice=$state(''), dragged=$state(''), over=$state(''), announcement=$state('')
  const questions=$derived(new Map(config.questions.map(q=>[q.id,q])))
  const available=$derived(config.questions.filter(q=>!q.archived&&!profile.questions.includes(q.id) &&
    name(q,q.id).toLowerCase().includes(query.trim().toLowerCase())))
  const related=$derived(new Map(profile.questions.map(id=>[id,questionReferences(config,id).rules.filter(rule=>
    rule.enabled!==false && (isGroundRule(rule) || profile.ruleIds?.includes(rule.id)))])))

  function name(q:Question|undefined,id:string) {return q?.name??q?.label??prompts[id as keyof typeof prompts]??id}
  function conditional(id:string) {
    return questions.get(id)?.defaultVisible===false || related.get(id)?.some(r=>r.when.op!=='always')
  }
  async function move(id:string,destination:number,focus?:'up'|'down') {
    const from=profile.questions.indexOf(id)
    if(from<0 || destination<0 || destination>=profile.questions.length || from===destination) return
    profile.questions.splice(from,1)
    profile.questions.splice(destination,0,id)
    announcement=`${name(questions.get(id),id)} moved to position ${destination+1}.`
    if(focus) {
      await tick()
      const row=[...list.querySelectorAll('li[data-question]')].find(el=>el.getAttribute('data-question')===id)
      const button=row?.querySelector<HTMLButtonElement>(`button[data-move="${focus}"]:not(:disabled)`)
      ;(button??row?.querySelector<HTMLElement>('a'))?.focus()
    }
  }
  function attach() {
    if(available.some(q=>q.id===choice)) profile.questions.push(choice)
  }
  function toggleRule(id:string) {
    const members=profile.ruleIds??[]
    profile.ruleIds=members.includes(id)?members.filter(key=>key!==id):[...members,id]
  }
</script>

<a href="#rules-profiles/profiles">← Profiles</a>
<header><h2>{profile.label}</h2><button data-primary onclick={()=>{choice='';query='';picker.show()}}>+ Question</button></header>
<div class="columns">
  <section>
    <h3>Question sequence</h3>
    <p>Drag the handle or use the arrow buttons to reorder.</p>
    <ol bind:this={list}>
      {#each profile.questions as id,i (id)}
        {@const q=questions.get(id)}
        {#if i===0 || questions.get(profile.questions[i-1])?.context!==q?.context}
          <li class="context" aria-hidden="true">{q?.context.replaceAll('_',' ')??'Missing context'}</li>
        {/if}
        <li data-question={id} class:over={over===id && dragged!==id}
          ondragover={e=>{if(dragged){e.preventDefault();over=id}}}
          ondrop={e=>{e.preventDefault();void move(dragged,i);dragged=over=''}}>
          <span class="handle" draggable="true" aria-hidden="true"
            ondragstart={e=>{dragged=id;e.dataTransfer?.setData('text/plain',id)}}
            ondragend={()=>dragged=over=''}>⠿</span>
          <span class="order">{String(i+1).padStart(2,'0')}</span>
          <div class="record"><a href={'#rules-profiles/questions/'+encodeURIComponent(id)}>{name(q,id)}</a>
            <small>{q?.kind.replaceAll('-',' ')}{conditional(id)?' · Conditional':''}{related.get(id)?.length?' · '+related.get(id)?.length+' rules':''}</small>
          </div>
          <div class="actions">
            <button type="button" data-move="up" aria-label={'Move '+name(q,id)+' up'} disabled={i===0} onclick={()=>move(id,i-1,'up')}>↑</button>
            <button type="button" data-move="down" aria-label={'Move '+name(q,id)+' down'} disabled={i===profile.questions.length-1} onclick={()=>move(id,i+1,'down')}>↓</button>
            <button type="button" aria-label={'Detach '+name(q,id)} disabled={profile.questions.length===1} onclick={()=>profile.questions.splice(i,1)}>Detach</button>
          </div>
        </li>
      {/each}
    </ol>
    <span class="sr" role="status">{announcement}</span>
  </section>
  <section class="summary">
    <h3>Profile preview</h3>
    <p>{profile.questions.length} questions in authored order. Applicable character and appearance steps repeat for each entity during tagging.</p>
    <div class="counts">
      {#each [...new Set(profile.questions.map(id=>questions.get(id)?.context))].filter(Boolean) as context}
        <div><span>{context?.replaceAll('_',' ')}</span><b>{profile.questions.filter(id=>questions.get(id)?.context===context).length}</b></div>
      {/each}
    </div>
    <details>
      <summary>Profile settings and active rules</summary>
      <label>Profile name <input required bind:value={profile.label}/></label>
      <h4>Ground rules</h4>
      {#each config.rules.filter(isGroundRule) as rule}
        <a href={'#rules-profiles/rules/'+encodeURIComponent(rule.id)}>{rule.label??rule.id}{rule.enabled===false?' · Disabled':''}</a>
      {:else}<p>No ground rules.</p>{/each}
      <h4>Profile rules</h4>
      <div class="actions">
        {#each config.rules.filter(r=>!isGroundRule(r)) as rule}
          <button aria-pressed={profile.ruleIds?.includes(rule.id)??false} onclick={()=>toggleRule(rule.id)}>{rule.label??rule.id}{rule.enabled===false?' · Disabled':''}</button>
        {:else}<p>No profile rules.</p>{/each}
      </div>
    </details>
  </section>
</div>
<Confirm bind:this={picker} title="Attach reusable question" action="Attach" blocked={!choice} confirm={attach}>
  <label>Find a question <input type="search" bind:value={query} oninput={()=>choice=''}/></label>
  <div class="picker">
    {#each available as q (q.id)}
      <label><input type="radio" name="attach-question" value={q.id} bind:group={choice}/><span>{name(q,q.id)} <small>{q.context}</small></span></label>
    {:else}<p>No available questions match. <a href="#rules-profiles/questions">Open Questions</a></p>{/each}
  </div>
</Confirm>

<style>
  header,.actions{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
  header{justify-content:space-between;margin:12px 0}
  h2,h3,h4,p{margin:0 0 8px} h2{font-size:20px} h3{font-size:15px}
  p,small,.order,.context{color:var(--sub)}
  .columns{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:20px;align-items:start}
  .summary{border:1px solid var(--line);background:var(--panel);padding:12px}
  .counts>div{display:flex;justify-content:space-between;border-top:1px solid var(--line);padding:6px 0;text-transform:capitalize}
  ol{list-style:none;padding:0;margin:0}
  li[data-question]{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:6px 4px}
  li.over{box-shadow:inset 0 2px var(--accent)}
  .context{font-size:11px;text-transform:uppercase;letter-spacing:.06em;margin-top:8px}
  .handle{cursor:grab;color:var(--sub);padding:3px;font-size:17px}
  .record a{font-weight:600}.record small,.summary details>a{display:block}
  details{border-top:1px solid var(--line);margin-top:8px;padding-top:8px}
  summary{cursor:pointer} label{display:grid;gap:4px;margin:8px 0}
  .picker{max-height:40vh;overflow:auto}.picker label{display:flex;align-items:center}
  h4{margin-top:12px}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  @media(max-width:850px){.columns{grid-template-columns:1fr}}
  @media(max-width:540px){li[data-question]{grid-template-columns:auto auto minmax(0,1fr)}li .actions{grid-column:3}}
</style>
