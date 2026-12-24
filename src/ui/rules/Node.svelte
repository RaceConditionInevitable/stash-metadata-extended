<script lang="ts">
  import Node from './Node.svelte'
  import ReferenceTree from '../shared/ReferenceTree.svelte'
  import GenderField from '../shared/GenderField.svelte'
  import {categorySubjectTypes,type Expression,type Action,type RuleConfig,type Scope} from '../../core/rules/config'
  import type {Definition} from '../../core/model'
  import type {Category} from '../../core/taxonomy'
  let {value,change,config,definitions,categories,artwork=[],action=false,depth=0,targets=['current','scene'],scope='scene',boundScopes={},embedded=false}:
    {value:Expression|Action,change:(v:Expression|Action)=>void,config:RuleConfig,definitions:Definition[],
      categories:Category[],artwork?:{key:string,native?:string,artwork:string|null}[],action?:boolean,depth?:number,targets?:string[],scope?:Scope,boundScopes?:Record<string,Scope>,embedded?:boolean}=$props()
  import {prompts} from '../../core/questionnaire'
  const conditions={always:'Always',hasCategory:'Has category tag',explicitAbsentCategory:'Category explicitly absent',categoryCount:'Recorded category count',all:'All conditions',any:'Any condition',not:'Negate',hasTag:'Has tag',explicitAbsent:'Explicitly absent',
    reviewed:'Review state',equals:'Field equals',compare:'Number comparison',exists:'Any entity matches',count:'Entity count'}
  const actions={showQuestion:'Show question',hideQuestion:'Hide question',require:'Require review',completeness:'Completeness contribution',
    showCategory:'Show category',hideCategory:'Hide category',suggestTag:'Suggest tag',default:'Default suggestion',
    disallow:'Disallow tag',derive:'Derive proposal',suggestAssignment:'Suggest assignment',cardinality:'Limit tag count',categoryCardinality:'Limit category count',disallowCategory:'Disallow category tags',suggestCategory:'Suggest category'}
  const kind=$derived('op' in value?value.op:value.type)
  const nodeScope=$derived('target' in value?(value.target==='scene'?'scene':value.target==='current'?scope:boundScopes[value.target]??scope):scope)
  const fields=$derived(value as unknown as Record<string,unknown>)
  const definition=$derived(definitions.find(d=>d.key===fields.tagKey))
  const signature=$derived(definition?.signatures.find(s=>s.id===fields.signatureId))
  const questions=$derived(config.questions.filter(q=>!q.archived&&q.context===nodeScope))
  const allowedTypes=$derived('categoryId' in value && kind!=='showCategory'&&kind!=='hideCategory'
    ?categorySubjectTypes(nodeScope,typeof fields.includeLinked==='boolean'?fields.includeLinked:undefined):[nodeScope])
  const eligible=$derived(new Set(definitions.filter(d=>d.signatures.some(s=>
    s.slots.some(slot=>slot.allowedTypes.some(type=>allowedTypes.includes(type))))).map(d=>d.key)))
  function update(key:string,next:unknown) {
    const copy={...fields,[key]:next}
    if(key==='tagKey') {delete copy.signatureId;delete copy.slotId}
    if(key==='signatureId') delete copy.slotId
    if(key==='field' && next==='gender') copy.value=''
    if(key==='target' && next==='scene') delete copy.includeLinked
    if(next==='' && ['as','of','status','signatureId','slotId'].includes(key)) delete copy[key]
    change(copy as unknown as Expression|Action)
  }
  function leaf():Expression {return {op:'count',entityType:'character',comparison:'gte',value:1}}
  function choose(type:string) {
    let v:Record<string,unknown>
    if(action) {
      v={type}
      if(['showQuestion','hideQuestion','require','completeness'].includes(type)) v.questionId=config.questions.find(q=>q.context===scope&&!q.archived)?.id??''
      else if(['showCategory','hideCategory','disallowCategory','suggestCategory','categoryCardinality'].includes(type)) {
        v.categoryId=''
        if(type==='categoryCardinality') Object.assign(v,{min:0,max:1,countBy:'tags'})
      }
      else {v.tagKey='';if(type==='cardinality') Object.assign(v,{min:0,max:1})
        if(type==='derive'||type==='suggestAssignment') Object.assign(v,{signatureId:'',slotId:''})}
    } else {
      v={op:type}
      if(type==='always') {change({op:'always'});return}
      if(type==='all'||type==='any') v.args=[leaf()]
      else if(type==='not') v.arg=leaf()
      else if(type==='count'||type==='exists') {v.entityType='character';if(type==='count') Object.assign(v,{comparison:'gte',value:1})}
      else {v.target='current'
        if(type==='hasTag'||type==='explicitAbsent') v.tagKey=''
        if(['hasCategory','explicitAbsentCategory','categoryCount'].includes(type)) v.categoryId=''
        if(type==='categoryCount') Object.assign(v,{comparison:'gte',value:1,countBy:'tags'})
        if(type==='reviewed') v.questionId=config.questions.find(q=>q.context===scope&&!q.archived)?.id??''
        if(type==='equals') Object.assign(v,{field:'id',value:'1'})
        if(type==='compare') Object.assign(v,scope==='song_usage'?{field:'pitch',comparison:'gte',value:0}:
          {target:'scene',field:'durationSeconds',comparison:'gte',value:0})
      }
    }
    change(v as unknown as Expression|Action)
  }
  const options=(values:string[])=>values.map(v=>({id:v,label:v}))
  const equalFields:Partial<Record<Scope,string[]>>={character:['gender','identityStatus','performerId'],
    appearance:['characterId'],song_usage:['identityStatus','recordingId'],recording:['version']}
  const numberFields:Partial<Record<Scope,string[]>>={scene:['durationSeconds'],song_usage:['pitch','speed','sourceOffset']}
</script>
{#snippet selectField(label:string,key:string,items:{id:string,label:string}[],optional=false)}
  <label>{label}<select aria-label={label} value={String(fields[key]??'')} onchange={e=>update(key,e.currentTarget.value)}>
    <option value="">{optional?'Any / unset':'Choose…'}</option>
    {#if fields[key]&&!items.some(item=>item.id===fields[key])}<option value={String(fields[key])} disabled>Incompatible · {String(fields[key])}</option>{/if}
    {#each items as item}<option value={item.id}>{item.label}</option>{/each}
  </select></label>
{/snippet}
{#snippet numberField(label:string,key:string)}
  <label>{label}<input type="number" value={Number(fields[key]??0)} oninput={e=>update(key,e.currentTarget.valueAsNumber)}/></label>
{/snippet}
<div class="node" class:action class:embedded>
  <div class="type">{#if depth}<strong>Condition</strong>{/if}
    <select aria-label={action?'Action type':'Condition type'} value={kind} onchange={e=>choose(e.currentTarget.value)}>
      {#if action}
        <optgroup label="Applicability">{#each ['showQuestion','hideQuestion','showCategory','hideCategory'] as id}<option value={id}>{actions[id as keyof typeof actions]}</option>{/each}</optgroup>
        <optgroup label="Validation">{#each ['require','disallow','cardinality','disallowCategory','categoryCardinality','completeness'] as id}<option value={id}>{actions[id as keyof typeof actions]}</option>{/each}</optgroup>
        <optgroup label="Proposals">{#each ['suggestTag','suggestCategory','default','derive','suggestAssignment'] as id}<option value={id}>{actions[id as keyof typeof actions]}</option>{/each}</optgroup>
      {:else}
        <optgroup label="Logic">{#each ['all','any','not','always'] as id}<option value={id}>{conditions[id as keyof typeof conditions]}</option>{/each}</optgroup>
        <optgroup label="Evidence">{#each ['hasTag','explicitAbsent','hasCategory','explicitAbsentCategory','reviewed','equals','compare'] as id}<option value={id}>{conditions[id as keyof typeof conditions]}</option>{/each}</optgroup>
        <optgroup label="Collections">{#each ['exists','count','categoryCount'] as id}<option value={id}>{conditions[id as keyof typeof conditions]}</option>{/each}</optgroup>
      {/if}
    </select>
  </div>
  {#if 'args' in value}
    <div class="children">
      {#each value.args as child,i}
        <div class="child"><Node value={child} change={v=>update('args',value.args.map((a,j)=>i===j?v:a))} {config} {definitions} {categories} {artwork} {scope} {boundScopes} depth={depth+1} {targets}/>
          <button disabled={value.args.length===1} aria-label={'Remove condition '+(i+1)} onclick={()=>update('args',value.args.filter((_,j)=>i!==j))}>Remove</button></div>
      {/each}
      <button onclick={()=>update('args',[...value.args,leaf()])}>+ Add condition</button>
    </div>
  {:else if 'arg' in value}
    <Node value={value.arg} change={v=>update('arg',v)} {config} {definitions} {categories} {artwork} {scope} {boundScopes} depth={depth+1} {targets}/>
  {:else}
    <div class="fields">
      {#if 'target' in value}{@render selectField('Entity','target',options(targets))}{/if}
      {#if 'entityType' in value}
        {@render selectField('Collection','entityType',options(['character','appearance','song_usage']))}
      {/if}
      {#if 'tagKey' in value}
        <ReferenceTree kind="tag" selected={value.tagKey} change={key=>update('tagKey',key)} {categories} {definitions} {artwork} eligibleKeys={eligible}/>
        {@render selectField('Signature','signatureId',(definition?.signatures??[]).map(s=>({id:s.id,label:s.id})),true)}
        {#if signature}{@render selectField('Role','slotId',signature.slots.map(s=>({id:s.id,label:s.label})),true)}{/if}
      {/if}
      {#if 'questionId' in value}{@render selectField('Question','questionId',questions.map(q=>({id:q.id,label:q.name??q.label??prompts[q.id as keyof typeof prompts]??q.id})))}{/if}
      {#if 'categoryId' in value}
        <ReferenceTree kind="category" selected={value.categoryId} change={id=>update('categoryId',id)} {categories} {definitions} {artwork} eligibleKeys={eligible} includeDescendants={fields.includeDescendants!==false}/>
        {#if kind!=='showCategory'&&kind!=='hideCategory'}
          <div class="category-options"><label class="check"><input type="checkbox" checked={fields.includeDescendants!==false} onchange={e=>update('includeDescendants',e.currentTarget.checked)}/> Include descendant categories</label>
          {#if nodeScope==='performer'||nodeScope==='character'||fields.includeLinked===true}
            <label class="check"><input type="checkbox" checked={typeof fields.includeLinked==='boolean'?fields.includeLinked:nodeScope==='performer'||nodeScope==='character'} onchange={e=>update('includeLinked',e.currentTarget.checked)}/> Include {nodeScope==='performer'?'linked characters and appearances':'appearances'} in this scene</label>
          {/if}
          {#if kind==='categoryCount'||kind==='categoryCardinality'}
            <div class="comparison count-mode"><span>Count</span><div role="group" aria-label="Count category">
              <button aria-pressed={fields.countBy!=='assignments'} onclick={()=>update('countBy','tags')}>Distinct tags</button>
              <button aria-pressed={fields.countBy==='assignments'} onclick={()=>update('countBy','assignments')}>Assignments</button>
            </div></div>
          {/if}</div>
        {/if}
      {/if}
      {#if 'op' in value && value.op==='reviewed'}{@render selectField('Review status','status',options(['answered','reviewed-unknown','unreviewed','not-applicable']),true)}{/if}
      {#if 'field' in value}{@render selectField('Field','field',options(value.op==='equals'?['id',...(equalFields[nodeScope]??[])]:numberFields[nodeScope]??[]))}{/if}
      {#if 'comparison' in value}
        <div class="comparison"><span>Comparison</span><div role="group" aria-label="Comparison">
          {#each [{id:'eq',label:'=',title:'Equal to'},{id:'lt',label:'<',title:'Less than'},{id:'lte',label:'≤',title:'At most'},{id:'gt',label:'>',title:'Greater than'},{id:'gte',label:'≥',title:'At least'}] as op}
            <button aria-label={op.title} title={op.title} aria-pressed={value.comparison===op.id} onclick={()=>update('comparison',op.id)}>{op.label}</button>
          {/each}
        </div></div>
      {/if}
      {#if 'value' in value}
        {#if value.op==='equals'&&value.field==='gender'}
          <GenderField value={value.value} change={gender=>update('value',gender)}/>
        {:else if typeof value.value==='number'}{@render numberField('Value','value')}
        {:else}<label>Value<input value={value.value} oninput={e=>update('value',e.currentTarget.value)}/></label>{/if}
      {/if}
      {#if 'min' in value}{@render numberField('Minimum','min')}{@render numberField('Maximum','max')}{/if}
    </div>
    {#if 'entityType' in value}<details open={!!value.where}>
      <summary>Collection options{value.where?' · Filtered':''}</summary>
      <label>Bind entity as<input value={value.as??''} placeholder="Optional variable" oninput={e=>update('as',e.currentTarget.value)}/></label>
      {#if value.entityType==='appearance'}{@render selectField('Of character variable','of',options(Object.keys(boundScopes).filter(key=>boundScopes[key]==='character')),true)}{/if}
      {#if value.where}
        <Node value={value.where} change={v=>update('where',v)} {config} {definitions} {categories} {artwork} {scope} boundScopes={{...boundScopes,...(value.as?{[value.as]:value.entityType}:{})}} depth={depth+1} targets={[...targets,...(value.as?[value.as]:[])]}/>
        <button onclick={()=>update('where',undefined)}>Remove predicate</button>
      {:else}<button onclick={()=>update('where',leaf())}>+ Filter collection</button>{/if}
    </details>{/if}
  {/if}
</div>
<style>
  .node{padding:12px;border:1px solid var(--line);border-left:3px solid var(--accent);background:var(--panel);min-width:0}
  .node.action{border-left-color:var(--warning)}
  .node.embedded{padding:4px 0;border:0}
  .type{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}
  .type strong{color:var(--accent);font-size:12px;letter-spacing:.04em}
  .action .type strong{color:var(--warning)}
  .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:8px}
  label{display:grid;gap:4px;color:var(--sub);min-width:0}
  .fields:has(.category-options){grid-template-columns:repeat(2,minmax(0,1fr))}
  .category-options{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px}
  .check{display:flex;align-items:center;gap:6px}
  .check input{flex:none;width:16px;height:16px}
  .count-mode{flex:1 1 210px;max-width:320px}
  .count-mode button{font-size:13px;overflow-wrap:normal;white-space:normal}
  .comparison{display:grid;gap:4px;color:var(--sub);min-width:0}
  .comparison>div{display:flex;gap:2px;flex-wrap:wrap}.comparison button{margin:0;flex:1;padding:2px 6px;font-size:16px}
  .children{display:grid;gap:8px;padding-left:8px;border-left:1px solid var(--edge)}
  .child{display:grid;gap:4px;min-width:0}
  .child>button{justify-self:end}
  button{margin-top:4px}
  details{margin-top:8px}summary{cursor:pointer;color:var(--sub)}
  details>label{margin-top:6px;max-width:320px}
</style>
