<script lang="ts">
  import {onMount} from 'svelte'
  import {condition,describeCondition,type Expression,type Condition} from '../../core/search'
  import {searchLibrary} from '../../adapters/stash/search'
  import {paths} from '../taxonomy/catalog'
  import Notice from '../shared/Notice.svelte'
  import SearchChoice from '../shared/SearchChoice.svelte'
  import GenderField from '../shared/GenderField.svelte'
  import {sceneReader} from '../../adapters/stash/scenes'
  import ReferenceTree from '../shared/ReferenceTree.svelte'

  let {query=$bindable()}:{query:Expression}=$props()
  let library=$state.raw<Awaited<ReturnType<typeof searchLibrary>>>(),failed=$state(false)
  let kind=$state<Condition['kind']>('tag'),value=$state(''),role=$state('')
  let minimum=$state<number>(),start=$state<number>(),end=$state<number>()
  let editingIndex=$state<number>(),recording=$state(''),performerName=$state(''),detailed=$state(false)
  const loadPerformers=(q:string,page:number,signal:AbortSignal)=>sceneReader(signal).choices('performers',q,page)
  $effect(()=>{
    if(kind!=='performer'||!value)return
    const controller=new AbortController()
    const id=value
    sceneReader(controller.signal).performer(id).then(p=>{if(!controller.signal.aborted)performerName=p?.name??id}).catch(()=>{})
    return ()=>controller.abort()
  })
  const songLabel=(song:{title:string,artists:string[]})=>[song.title,...song.artists].join(' · ')
  const songs=$derived(library?.soundtrack?.songs??[])
  $effect(()=>{
    if(kind==='song'&&recording&&!value&&library){
      value=library.soundtrack.recordings.find(r=>r.id===recording)?.songId??''
    }
  })
  const recordings=$derived(library?.soundtrack?.recordings.filter(r=>r.songId===value)??[])
  const songChoices=$derived(songs.map(s=>({id:s.id,name:songLabel(s)})))
  const recordingChoices=$derived([{id:'',name:'Any recording'},...recordings.map(r=>({id:r.id,name:r.version}))])
  function editTerm(term:Condition,index:number){
    performerName='';editingIndex=index;kind=term.kind==='recording'?'song':term.kind;recording=term.kind==='recording'?term.value:'';value=term.kind==='recording'?library?.soundtrack?.recordings.find(r=>r.id===term.value)?.songId??'':'value' in term?term.value:'';role=term.kind==='tag'?term.role??'':'';minimum=term.kind==='tag'?term.minimum:undefined
    start='during' in term?term.during?.start:undefined;end='during' in term?term.during?.end:undefined;detailed=!!(role||minimum!==undefined||start!==undefined||end!==undefined)
  }
  $effect(()=>{if(editingIndex!==undefined&&editingIndex>=query.terms.length)resetBuilder()})
  function resetBuilder(){editingIndex=undefined;start=end=minimum=undefined;value=role=recording=performerName='';detailed=false}
  function removeTerm(index:number){query.terms.splice(index,1);if(editingIndex===index)resetBuilder();else if(editingIndex!==undefined&&editingIndex>index)editingIndex--}
  const tags=$derived(library?.tags.filter(t=>t.extension)??[])
  const eligibleTags=$derived(tags.filter(t=>kind!=='song-tag'&&kind!=='recording-tag'||t.extension?.signatures.some(s=>s.slots.some(r=>r.allowedTypes.includes(kind==='song-tag'?'song':'recording')))))
  const taxonomyChoices=$derived(kind==='category'?(library?.categories??[]).map(c=>({id:c.id,name:c.label})):eligibleTags)
  const definitions=$derived(eligibleTags.map(t=>({key:t.id,displayName:t.name,primaryCategoryId:t.extension?.primary??'uncategorized',secondaryCategoryIds:t.extension?.secondary??[]})))
  const artwork=$derived(eligibleTags.map(t=>({key:t.id,artwork:t.extension?.artwork??null})))
  const roles=$derived(new Map(tags.find(t=>t.id===value)?.extension?.signatures.flatMap(s=>
    s.slots.map(r=>[r.id,r.label] as const))))
  const candidate=$derived(condition.safeParse(kind==='unknown'||kind==='unknown-song'||kind==='no-soundtrack'?{kind}:kind==='usage-time'?{kind,during:{start,end}}:kind==='tag'?
    {kind,value,role:role||undefined,minimum,during:start===undefined&&end===undefined?undefined:{start,end}}:kind==='song'&&recording?{kind:'recording',value:recording}:{kind,value}))
  onMount(()=>{
    const controller=new AbortController()
    searchLibrary(paths,controller.signal).then(data=>library=data).catch(()=>failed=true)
    return ()=>controller.abort()
  })
</script>

<section class="group" aria-label="Contextual query">
<h3>Contextual conditions</h3>
<div class="scope">
<label>Match within
  <select bind:value={query.scope}>
    <option value="scene">Whole Scene</option>
    <option value="appearance">Same appearance</option>
    <option value="character">Same character across variants</option>
    <option value="song_usage">Same song usage</option>
  </select>
</label>
<label>Contexts
  <select bind:value={query.quantifier}>
    <option value="some">At least one</option><option value="every">Every (nonempty)</option><option value="none">None (nonempty)</option>
  </select>
</label>
<label>Conditions
  <select bind:value={query.op}><option value="and">All (AND)</option><option value="or">Any (OR)</option></select>
</label>
</div>
<div class="terms">
{#each query.terms as t,i}
  <div class="term"><span>{describeCondition(t,library?.index)}</span><div><button aria-label={'Edit '+describeCondition(t,library?.index)} onclick={()=>editTerm(t,i)}>Edit</button><button aria-label={'Remove '+describeCondition(t,library?.index)+' ×'} onclick={()=>removeTerm(i)}>×</button></div></div>
{:else}<p>No conditions added.</p>{/each}
</div>
<div class="builder">
<label>Condition
  <select bind:value={kind} onchange={()=>{value=role=recording=performerName='';start=end=minimum=undefined;detailed=false}}>
    <option value="tag">Confirmed tag or role</option><option value="category">Category subtree</option>
    <option value="gender">Character gender</option><option value="unknown">Unidentified character</option>
    <option value="performer">Linked Performer</option>
    <option value="song">Linked song</option><option value="song-tag">Linked song tag</option><option value="recording-tag">Linked recording tag</option><option value="unknown-song">Unidentified music</option><option value="no-soundtrack">No soundtrack (reviewed)</option><option value="usage-time">Music timing overlap</option><option value="without">Explicitly without</option><option value="missing">No recorded tag</option>
  </select>
</label>
{#if kind==='gender'}
  <GenderField {value} change={gender=>value=gender}/>
{:else if kind==='performer'}
  <SearchChoice label="Linked Performer" selection={value?{id:value,name:performerName||value}:null} load={loadPerformers}
    choose={item=>{value=item.id;performerName=item.name}} onClear={()=>{value='';performerName=''}}/>
{:else if kind==='song'}
  <SearchChoice label="Song" options={songChoices}
    selection={value?(songChoices.find(s=>s.id===value)??{id:value,name:value}):null}
    choose={item=>{value=item.id;recording=''}} onClear={()=>{value='';recording=''}}/>
  {#if value}
    <SearchChoice label="Recording (optional)" options={recordingChoices}
      selection={recordingChoices.find(r=>r.id===recording)??{id:recording,name:'Any recording'}}
      choose={item=>recording=item.id} onClear={()=>recording=''}/>
  {/if}
{:else if kind==='usage-time'}
  <label>Start (s)<input type="number" min="0" step="any" bind:value={start}/></label>
  <label>End (s)<input type="number" min="0" step="any" bind:value={end}/></label>
{:else if kind!=='unknown'&&kind!=='unknown-song'&&kind!=='no-soundtrack'}
  <SearchChoice label={kind==='category'?'Category':'Contextual tag'}
    options={taxonomyChoices}
    selection={value?(taxonomyChoices.find(t=>t.id===value)??{id:value,name:value}):null}
    choose={item=>{value=item.id;role=''}} onClear={()=>{value='';role=''}}/>
  {#if library}
    <details open><summary>Browse taxonomy</summary>
      {#key kind}
        <ReferenceTree kind={kind==='category'?'category':'selection'} selected={kind==='category'?value:''} change={id=>{value=id;role=''}} categories={library.categories} {definitions} {artwork} selectedTags={value?[value]:[]} changeTag={id=>{value=id;role=''}} showKeys={false} showEligibleList={false}/>
      {/key}
    </details>
  {/if}
{/if}
{#if kind==='tag'}
  <details bind:open={detailed}><summary>Detailed search</summary>
  <label>Role<select bind:value={role}><option value="">Any role</option>
    {#each [...roles] as [id,name]}<option value={id}>{name} · {id}</option>{/each}
  </select></label>
  <label>Minimum distinct characters in role<input type="number" min="1" bind:value={minimum}/></label>
  <div class="timing">
    <label>Start (s)<input type="number" min="0" step="any" bind:value={start}/></label>
    <label>End (s)<input type="number" min="0" step="any" bind:value={end}/></label>
  </div>
  <small>Leave both blank or enter an overlapping range with end after start.</small>
  </details>
{:else if kind==='without'}
  <small>Requires a reviewed exclusion on this exact context.</small>
{/if}
{#if failed}<Notice kind="error" message="Cannot read definitions. Check pending changes and reopen filters."/>{/if}
<button disabled={!candidate.success||(editingIndex===undefined&&query.terms.length>=32)} onclick={()=>{
  if(candidate.success){if(editingIndex===undefined)query.terms.push(candidate.data);else query.terms[editingIndex]=candidate.data}
  resetBuilder()
}}>{editingIndex===undefined?'Add condition':'Update condition'}</button>
{#if editingIndex!==undefined}<button onclick={resetBuilder}>Cancel condition edit</button>{/if}
</div>
</section>
<style>
  .group{border:1px solid var(--line);padding:10px;margin:8px 0}.group h3{margin:0 0 6px;font-size:15px}.scope{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))}.terms{display:grid;gap:4px;margin:8px 0}.term{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;background:var(--raised);border-left:2px solid var(--accent)}.term span{overflow-wrap:anywhere}.builder{display:grid;border-top:1px solid var(--line);padding-top:6px;gap:4px}
  label {display:grid;gap:4px;margin:8px 0;font-size:13px;min-width:0}
  input,select {width:100%;min-width:0}
  .timing,.term>div {display:flex;gap:8px}.timing label{flex:1;min-width:0}
  small {display:block;color:var(--sub)}
  summary {cursor:pointer;color:var(--accent);padding:4px 0}
  button {margin:4px 0;max-width:100%;overflow-wrap:anywhere}
</style>
