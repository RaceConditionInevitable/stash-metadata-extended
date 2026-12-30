<script lang="ts">
  let {search=$bindable(''),sort=$bindable('Default'),list=$bindable(false),size=$bindable(310),
    paged=$bindable(false),label,count,pagesOnly=false,sorts=["Default","A–Z","Z–A"],filters,inspect,options,
    minSize=100,maxSize=460,step=10}:{
    search?:string,sort?:string,list?:boolean,size?:number,paged?:boolean,label:string,
    options?:import("svelte").Snippet,pagesOnly?:boolean,sorts?:readonly string[],count:number,filters:()=>void,inspect:()=>void,
    minSize?:number,maxSize?:number,step?:number
  }=$props()
</script>
<div class="toolbar smx-toolbar" role="group" aria-label="Display and search">
  <input type="search" aria-label={'Search '+label} placeholder={'Search '+label.toLowerCase()+'…'} bind:value={search}/>
  <button onclick={filters}>Filters ({count})</button>
  <select aria-label="Sort" bind:value={sort}>{#each sorts as option}<option>{option}</option>{/each}</select>
  {#if !pagesOnly}<select class="push" aria-label="Navigation mode" bind:value={paged}>
    <option value={false}>Continuous</option><option value={true}>Pages</option>
  </select>{/if}
  <button class:push={pagesOnly} aria-pressed={!list} onclick={()=>list=false}>Grid</button>
  <button aria-pressed={list} onclick={()=>list=true}>List</button>
  <label class="smx-meta">Size <input aria-label="Image size" type="range" min={minSize} max={maxSize} step={step} bind:value={size} disabled={list}/>{size}px</label>
  {@render options?.()}
  <button onclick={inspect}>Inspector</button>
</div>
<style>
  .toolbar { margin-bottom:var(--space-3) }
  label { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-2); font-variant-numeric:tabular-nums; min-width:0 }
  input[type=search] { width:min(300px,100%); min-width:0 }
  input[type=range] { width:88px; max-width:100% }
  select { min-width:0 }
  .push { margin-left:auto }
  @media(max-width:1100px) { .push { margin-left:0 } }
</style>
