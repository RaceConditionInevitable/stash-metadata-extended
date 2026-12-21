<script lang="ts">
  import {onMount} from 'svelte'
  import {condition,describeCondition,type Expression,type Condition} from '../../core/search'
  import {searchLibrary} from '../../adapters/stash/search'
  import {paths} from '../taxonomy/catalog'
  import Notice from '../shared/Notice.svelte'

  let {query=$bindable()}:{query:Expression}=$props()
  let library=$state.raw<Awaited<ReturnType<typeof searchLibrary>>>(),failed=$state(false)
  let kind=$state<Condition['kind']>('tag'),value=$state(''),role=$state('')
  let minimum=$state<number>(),start=$state<number>(),end=$state<number>()
  const tags=$derived(library?.tags.filter(t=>t.extension)??[])
  const roles=$derived(new Map(tags.find(t=>t.id===value)?.extension?.signatures.flatMap(s=>
    s.slots.map(r=>[r.id,r.label] as const))))
  const candidate=$derived(condition.safeParse(kind==='unknown'||kind==='unknown-song'||kind==='no-soundtrack'?{kind}:kind==='usage-time'?{kind,during:{start,end}}:kind==='tag'?
    {kind,value,role:role||undefined,minimum,during:start===undefined&&end===undefined?undefined:{start,end}}:{kind,value}))
  onMount(()=>{
    const controller=new AbortController()
    searchLibrary(paths,controller.signal).then(data=>library=data).catch(()=>failed=true)
    return ()=>controller.abort()
  })
</script>

<label>Match within
  <select bind:value={query.scope}>
    <option value="appearance">Same appearance</option>
    <option value="character">Same character across variants</option>
    <option value="scene">Whole scene</option><option value="song_usage">Same song usage</option>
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
{#each query.terms as t,i}
  <button onclick={()=>query.terms.splice(i,1)}>Remove {describeCondition(t,library?.index)} ×</button>
{/each}
<label>Condition
  <select bind:value={kind} onchange={()=>{value='';role=''}}>
    <option value="tag">Confirmed tag or role</option><option value="category">Category subtree</option>
    <option value="gender">Character gender</option><option value="unknown">Unidentified character</option>
    <option value="performer">Linked performer ID</option>
    <option value="song">Linked song</option><option value="song-tag">Linked song tag</option><option value="recording-tag">Linked recording tag</option><option value="recording">Linked recording</option><option value="unknown-song">Unidentified music</option><option value="no-soundtrack">No soundtrack (reviewed)</option><option value="usage-time">Music timing overlap</option><option value="without">Explicitly without</option><option value="missing">No recorded tag</option>
  </select>
</label>
{#if kind==='gender'||kind==='performer'}
  <label>{kind==='gender'?'Gender':'Performer ID'}<input bind:value/></label>
{:else if kind==='song'||kind==='recording'}
  <label>{kind==='song'?'Song':'Recording'}<select bind:value><option value="">Choose…</option>
    {#each kind==='song'?library?.soundtrack?.songs??[]:library?.soundtrack?.recordings??[] as r}
      <option value={r.id}>{'title' in r?r.title:(library?.soundtrack?.songs.find(s=>s.id===r.songId)?.title??'')+' · '+r.version}</option>
    {/each}
  </select></label>
{:else if kind==='usage-time'}
  <label>Start (s)<input type="number" min="0" step="any" bind:value={start}/></label>
  <label>End (s)<input type="number" min="0" step="any" bind:value={end}/></label>
{:else if kind!=='unknown'&&kind!=='unknown-song'&&kind!=='no-soundtrack'}
  <label>{kind==='category'?'Category':'Contextual tag'}
    <select bind:value onchange={()=>role=''}>
      <option value="">Choose…</option>
      {#if kind==='category'}
        {#each library?.categories??[] as c}<option value={c.id}>{c.label} · {c.id}</option>{/each}
      {:else}
        {#each tags.filter(t=>kind!=='song-tag'&&kind!=='recording-tag'||t.extension?.signatures.some(s=>s.slots.some(r=>r.allowedTypes.includes(kind==='song-tag'?'song':'recording')))) as tag}<option value={tag.id}>{tag.name} · #{tag.id}</option>{/each}
      {/if}
    </select>
  </label>
{/if}
{#if kind==='tag'}
  <label>Role<select bind:value={role}><option value="">Any role</option>
    {#each [...roles] as [id,name]}<option value={id}>{name} · {id}</option>{/each}
  </select></label>
  <label>Minimum distinct characters in role<input type="number" min="1" bind:value={minimum}/></label>
  <div>
    <label>Start (s)<input type="number" min="0" step="any" bind:value={start}/></label>
    <label>End (s)<input type="number" min="0" step="any" bind:value={end}/></label>
  </div>
  <small>Leave both blank or enter an overlapping range with end after start.</small>
{:else if kind==='without'}
  <small>Requires a reviewed exclusion on this exact context.</small>
{/if}
{#if failed}<Notice kind="error" message="Cannot read definitions. Check pending changes and reopen filters."/>{/if}
<button disabled={!candidate.success||query.terms.length>=32} onclick={()=>{
  if(candidate.success) query.terms.push(candidate.data)
  start=end=minimum=undefined
  value=role=''
}}>Add condition</button>
<style>
  label {display:grid;gap:4px;margin:8px 0;font-size:13px;min-width:0}
  input,select {width:100%;min-width:0}
  div {display:flex;gap:8px}
  small {display:block;color:var(--sub)}
  button {margin:4px 0;max-width:100%;overflow-wrap:anywhere}
</style>
