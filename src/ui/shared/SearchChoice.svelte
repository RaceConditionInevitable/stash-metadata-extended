<script lang="ts">
  type Choice={id:string,name:string}
  let {label,options=[],selected='',choose,load,disabled=false}:{label:string,options?:Choice[],selected?:string,choose:(choice:Choice)=>void,load?:(query:string,page:number,signal:AbortSignal)=>Promise<{rows:Choice[],count:number}>,disabled?:boolean}=$props()
  const id=$props.id()
  let open=$state(false),query=$state(''),active=$state(0),page=$state(1)
  let remote=$state.raw<{rows:Choice[],count:number}>(),failed=$state(false)
  const matches=$derived(load?remote?.rows??[]:options.filter(item=>item.name.toLowerCase().includes(query.trim().toLowerCase())))
  $effect(()=>{
    if(!open||!load)return
    const search=query,n=page,reader=load,controller=new AbortController()
    remote=undefined;failed=false
    const timer=setTimeout(()=>reader(search,n,controller.signal).then(result=>{
      if(!controller.signal.aborted)remote=result
    }).catch(()=>{if(!controller.signal.aborted)failed=true}),180)
    return ()=>{clearTimeout(timer);controller.abort()}
  })
  function show(){if(!open){query='';page=1;active=0;open=true}}
  function pick(item:Choice){choose(item);open=false;query=''}
  function key(event:KeyboardEvent){
    if(event.key==='Escape'&&open){event.preventDefault();open=false;return}
    if(event.key==='Enter'&&open&&matches[active]){event.preventDefault();pick(matches[active]);return}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault()
      if(!open){show();return}
      if(matches.length){
        active=(active+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length
        document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})
      }
    }
  }
</script>

<label for={id}>{label}</label>
<div class="search" onfocusout={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))open=false}}>
  <input {id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={id+'-list'}
    aria-activedescendant={open&&matches[active]?id+'-'+active:undefined} autocomplete="off" {disabled}
    placeholder={'Search '+label.toLowerCase()+'…'} value={open?query:selected}
    onfocus={show} onclick={show} oninput={event=>{query=event.currentTarget.value;open=true;page=1;active=0}} onkeydown={key}/>
  {#if open}
    <div class="menu">
      <div role="listbox" id={id+'-list'} aria-label={'Available '+label.toLowerCase()}>
        {#each matches as item,i (item.id)}
          <button role="option" tabindex="-1" id={id+'-'+i} aria-selected={active===i} onmousedown={event=>event.preventDefault()} onclick={()=>pick(item)}>{item.name}</button>
        {:else}<small role="status">{failed?'Cannot load choices.':load&&!remote?'Loading…':'No matches'}</small>{/each}
      </div>
      {#if remote&&(page>1||page*12<remote.count)}
        <div class="pages"><button disabled={page===1} onclick={()=>{page--;active=0}}>Previous</button><button disabled={page*12>=remote.count} onclick={()=>{page++;active=0}}>Next</button></div>
      {/if}
    </div>
  {/if}
</div>
<style>
  label{display:block;font-size:13px;margin:6px 0 4px}
  .search{position:relative;min-width:0}
  input{width:100%;min-width:0}
  .menu{position:absolute;inset:100% 0 auto;z-index:3;background:var(--panel);border:1px solid var(--edge);max-height:230px;overflow:auto;padding:4px}
  .menu button[role=option]{display:block;text-align:left;width:100%;border:0}
  .menu button[aria-selected=true]{background:var(--active);color:var(--accent)}
  .pages{display:flex;justify-content:space-between}
  small{color:var(--sub)}
</style>
