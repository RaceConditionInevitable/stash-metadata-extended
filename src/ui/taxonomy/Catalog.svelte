<script lang="ts">
  import {untrack} from 'svelte'
  import {catalog,image} from './catalog'
  import {newExtension,type Edit,type Snapshot,type indexLibrary} from '../../core/taxonomy'
  let {data,index,instance,review}:{
    data:Snapshot,index:ReturnType<typeof indexLibrary>,instance:string,review:(edit:Edit)=>void
  }=$props()
  let draft=$state<Record<string,string>>(untrack(()=>Object.fromEntries(index.mappings)))
  let active=$state('')
  let search=$state('')
  let filter=$state('')
  const rows=$derived(catalog.filter(row=>(row.displayName+' '+row.key).toLowerCase().includes(filter.trim().toLowerCase())))
  const tags=$derived([...data.tags].sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id)))
  const names=$derived(new Map(tags.map(t=>[t.id,t.name+' · ID '+t.id])))
  const choices=$derived(tags.filter(t=>names.get(t.id)!.toLowerCase().includes(search.trim().toLowerCase())))
  const used=$derived(new Map(Object.entries(draft).map(([key,id])=>[id,key])))
  const dirty=$derived(catalog.filter(row=>draft[row.key]!==index.mappings.get(row.key)))
  function choose(key:string,id?:string) {
    if(id) draft[key]=id
    else delete draft[key]
    active=search=''
  }
  function preview(){
    const values=tags.flatMap(tag=>{
      const catalogKey=used.get(tag.id)??null
      if((tag.extension?.catalogKey??null)===catalogKey) return []
      return [{...tag,extension:{...(tag.extension??newExtension(instance,tag.id)),catalogKey}}]
    })
    review({type:'tags',values})
  }
</script>

<div class="catalog">
  <p>{used.size} of {catalog.length} paths mapped · Instance {data.registry.instanceId??'not configured'}</p>
  <p>Choose an existing tag for each path. Clear its previous mapping to move it. Mapping leaves artwork unchanged.</p>
  <div class="tools">
    <label>Filter catalog <input type="search" bind:value={filter}/></label>
    <button disabled={!dirty.length} onclick={()=>{draft=Object.fromEntries(index.mappings);active=search=''}}>Discard</button>
    <button data-primary disabled={!dirty.length} onclick={preview}>Review changes ({dirty.length})</button>
  </div>
  {#each rows as row (row.key)}
    {@const id=draft[row.key]}
    <div class="mapping">
      <img src={image(row.key)} alt="" loading="lazy" width="48" height="48"/>
      <div><strong>{row.displayName}</strong><small>{row.key}</small></div>
      <div>
        <div class="selection">
          <span>{id?names.get(id):'Unmapped'}</span>
          {#if id}<button onclick={()=>choose(row.key)}>Clear</button>{/if}
        </div>
        <input type="search" aria-label={'Search tags for '+row.key} placeholder="Search tags by name or ID"
          value={active===row.key?search:''}
          onfocus={()=>{if(active!==row.key) search='';active=row.key}}
          oninput={e=>{active=row.key;search=e.currentTarget.value}}
          onkeydown={e=>{if(e.key==='Escape') active=search=''}}/>
        {#if active===row.key}
          <div class="results">
            {#each choices as tag (tag.id)}
              {@const other=used.get(tag.id)}
              <button disabled={!!other && other!==row.key} onclick={()=>choose(row.key,tag.id)}>
                {names.get(tag.id)}{other && other!==row.key?' · '+other:''}
              </button>
            {:else}<p>No matching tags.</p>{/each}
          </div>
          <button onclick={()=>active=search=''}>Close results</button>
        {/if}
      </div>
    </div>
  {:else}<p>No matching catalog paths.</p>{/each}
</div>

<style>
  .catalog { width:100%; max-width:960px }
  .tools,.selection { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
  .tools { position:sticky; top:44px; background:var(--bg); padding:12px 0; z-index:1 }
  label { display:flex; flex-wrap:wrap; gap:8px; align-items:center; flex:1 }
  .mapping { display:grid; grid-template-columns:48px minmax(0,1fr) minmax(0,1fr); align-items:start; gap:12px; padding:12px 0; border-top:1px solid var(--line); overflow-wrap:anywhere }
  small,p { display:block; color:var(--sub) }
  input { width:100%; min-width:0; flex:1; margin:4px 0 }
  .results { display:grid; max-height:220px; overflow:auto }
  .results button { text-align:left; height:auto; min-height:32px; white-space:normal; overflow-wrap:anywhere }
  @media(max-width:700px){
    .mapping { grid-template-columns:48px minmax(0,1fr) }
    .mapping>div:last-child { grid-column:1/-1 }
    .tools { position:static }
    label { flex-basis:100% }
  }
</style>
