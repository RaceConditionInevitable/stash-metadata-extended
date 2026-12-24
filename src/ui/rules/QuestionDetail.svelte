<script lang="ts">
  import type {RuleConfig,Scope} from '../../core/rules/config'
  import {categoryTagKeys} from '../../core/rules/config'
  import {isGuidedSignature,prompts} from '../../core/questionnaire'
  import {questionReferences,replaceQuestionReferences,type Question} from '../../core/rules/questions'
  import type {ruleLibrary} from '../../adapters/stash/rules'
  import {image} from '../taxonomy/catalog'
  import Picture from '../taxonomy/Picture.svelte'
  import CategoryPicker from './CategoryPicker.svelte'
  import Confirm from '../shared/Confirm.svelte'
  import Notice from '../shared/Notice.svelte'

  let {question,config,library,saved,original,duplicate}:{question:Question,config:RuleConfig,
    library:Awaited<ReturnType<typeof ruleLibrary>>,saved:boolean,original?:Question,
    duplicate:()=>void}=$props()
  const refs=$derived(questionReferences(config,question.id))
  const sourceRefs=$derived(original?questionReferences(config,original.id):undefined)
  const singleton=$derived(question.kind==='roster'||question.kind==='song-usages')
  const art=$derived(new Map(library.artwork.map(item=>[item.key,item])))
  const preview=$derived.by(()=>{
    const keys=new Set(question.tagKeys)
    if(question.categoryId) for(const key of categoryTagKeys({categoryId:question.categoryId,includeDescendants:question.includeDescendants},
      library.definitions,library.categories)) keys.add(key)
    if(question.kind!=='tag-selection' && question.kind!=='review') return []
    return library.definitions.filter(d=>(question.kind==='review'||keys.has(d.key)) &&
      d.signatures.some(s=>isGuidedSignature(s)&&s.slots[0].allowedTypes.includes(question.context)))
  })
  const scopes:Scope[]=['scene','character','appearance','performer','song_usage','recording']
  let selectedProfiles=$state<string[]>([]), selectedRules=$state<string[]>([]), error=$state('')
  let replacement:Confirm
  function replace(){
    if(!original)return
    error=''
    try {replaceQuestionReferences(config,original.id,question.id,new Set(selectedProfiles),new Set(selectedRules))
      selectedProfiles=[];selectedRules=[]
    }catch(cause){error=String(cause)}
  }
</script>

<a href="#rules-profiles/questions">← Questions</a>
<header>
  <h2>{question.name??question.label??prompts[question.id as keyof typeof prompts]??question.id}</h2>
  <div class="actions">
    {#if !singleton}<button onclick={duplicate}>Duplicate</button>{/if}
    {#if !refs.profiles.length && !refs.rules.length && !singleton}
      <button onclick={()=>question.archived=question.archived?undefined:true}>{question.archived?'Restore question':'Archive question'}</button>
    {/if}
  </div>
</header>
{#if error}<Notice kind="error" message={error}/>{/if}
<div class="columns">
  <section>
    <label>Question name <input value={question.name??''} placeholder="Use prompt as name" oninput={e=>question.name=e.currentTarget.value.trim()?e.currentTarget.value:undefined}/></label>
    <label>Prompt <input required value={question.label??prompts[question.id as keyof typeof prompts]??''}
      oninput={e=>question.label=e.currentTarget.value}/></label>
    {#if saved || question.kind!=='tag-selection'}<p>Context · {question.context.replaceAll('_',' ')}</p>
    {:else}<label>Context <select aria-label="Context" bind:value={question.context}>{#each scopes as scope}<option value={scope}>{scope.replaceAll('_',' ')}</option>{/each}</select></label>{/if}
    {#if saved}<p class="hint">Saved context, sources and answer semantics stay with this question. {singleton?'This is a built-in workflow question.':'Duplicate to change them.'}</p>{/if}
    <div class="section">
      <h3>Answer sources</h3>
      {#if question.kind==='tag-selection'}
        <CategoryPicker categories={library.categories} definitions={library.definitions} artwork={library.artwork}
          scope={question.context} category={question.categoryId??''} tags={question.tagKeys}
          bind:descendants={question.includeDescendants} readonly={saved}
          onchange={(category,tags)=>{question.categoryId=category||undefined;question.tagKeys=tags}}/>
      {:else}<p>{question.kind==='review'?'All compatible tags for this context.':'Built-in '+question.kind.replaceAll('-',' ')+' workflow.'}</p>{/if}
      <details>
        <summary>Visibility and answer settings</summary>
        <label class="check"><input type="checkbox" disabled={saved} bind:checked={question.defaultVisible}/> Visible by default</label>
        {#if question.kind==='tag-selection'}<label class="check"><input type="checkbox" disabled={saved} bind:checked={question.closedWorld}/> Closed-world inference for blanket None answers</label>{/if}
        <p>Visibility, requirement and completeness rules use the existing rule evaluator.</p>
        <small>Stable ID · {question.id}</small>
      </details>
    </div>
    <div class="section">
      <h3>References</h3>
      <p>Profiles · {#each refs.profiles as p,i}{i?', ':''}<a href={'#rules-profiles/profiles/'+encodeURIComponent(p.id)}>{p.label}</a>{:else}None{/each}</p>
      <p>Rules · {#each refs.rules as r,i}{i?', ':''}<a href={'#rules-profiles/rules/'+encodeURIComponent(r.id)}>{r.label??r.id}</a>{:else}None{/each}</p>
      {#if refs.profiles.length || refs.rules.length}<small>Name and prompt edits apply everywhere this question is referenced.</small>{/if}
      {#if original && sourceRefs && (sourceRefs.profiles.length||sourceRefs.rules.length)}
        <button onclick={()=>{selectedProfiles=[];selectedRules=[];replacement.show()}}>Replace selected references…</button>
      {/if}
    </div>
  </section>
  <section class="preview">
    <h3>Question preview</h3>
    <p>{question.label??prompts[question.id as keyof typeof prompts]??'Enter a prompt'}</p>
    <small>{question.context.replaceAll('_',' ')}{question.kind==='tag-selection'||question.kind==='review'?' · '+preview.length+' candidate tags':''}</small>
    <div class="tiles">
      {#each preview as tag (tag.key)}
        {@const artwork=art.get(tag.key)}
        <div title={tag.key}><Picture src={artwork?.native??image(artwork?.artwork)} fallback={{kind:'tag',id:tag.key}}/><strong>{tag.displayName}</strong></div>
      {/each}
    </div>
  </section>
</div>
<Confirm bind:this={replacement} title="Replace question references" action="Stage replacement" confirm={replace} blocked={!selectedProfiles.length&&!selectedRules.length}>
  <p>Only selected profiles and rules will point to this question. Existing answers stay on the original question.</p>
  {#each sourceRefs?.profiles??[] as p}<label class="check"><input type="checkbox" value={p.id} bind:group={selectedProfiles}/> Profile · {p.label}</label>{/each}
  {#each sourceRefs?.rules??[] as r}<label class="check"><input type="checkbox" value={r.id} bind:group={selectedRules}/> Rule · {r.label??r.id}</label>{/each}
</Confirm>

<style>
  header,.actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  header{justify-content:space-between;margin:12px 0}
  h2,h3,p{margin:0 0 8px}h2{font-size:20px}h3{font-size:15px}
  .columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start}
  .section{border-top:1px solid var(--line);padding-top:12px;margin-top:12px}
  label{display:grid;gap:4px;margin:8px 0}
  label.check{display:flex;align-items:center}
  .hint,small{color:var(--sub)}summary{cursor:pointer}
  .preview{border:1px solid var(--line);background:var(--panel);padding:12px}
  .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100px,100%),1fr));gap:12px;margin-top:12px}
  .tiles strong{display:block;font-size:12px;margin:4px 0}
  @media(max-width:860px){.columns{grid-template-columns:1fr}}
</style>
