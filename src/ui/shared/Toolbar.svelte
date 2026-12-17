<script lang="ts">
  let {search=$bindable(''),sort=$bindable('Default'),list=$bindable(false),size=$bindable(310),
    paged=$bindable(false),label,count,filters,inspect}:{
    search?:string,sort?:string,list?:boolean,size?:number,paged?:boolean,label:string,
    count:number,filters:()=>void,inspect:()=>void
  }=$props()
</script>
<div role="group" aria-label="Display and search">
  <input type="search" aria-label={'Search '+label} placeholder={'Search '+label.toLowerCase()+'…'} bind:value={search}/>
  <button onclick={filters}>Filters ({count})</button>
  <select aria-label="Sort" bind:value={sort}><option>Default</option><option>A–Z</option><option>Z–A</option></select>
  <select class="push" aria-label="Navigation mode" bind:value={paged}>
    <option value={false}>Continuous</option><option value={true}>Pages</option>
  </select>
  <button aria-pressed={!list} onclick={()=>list=false}>Grid</button>
  <button aria-pressed={list} onclick={()=>list=true}>List</button>
  <label>Size <input aria-label="Image size" type="range" min="100" max="460" step="10" bind:value={size} disabled={list}/>{size}px</label>
  <button onclick={inspect}>Inspector</button>
</div>
<style>
  div,label { display:flex; flex-wrap:wrap; align-items:center; gap:8px }
  div { margin-bottom:12px }
  input[type=search] { width:min(300px,100%) }
  label { font-size:12px; color:var(--sub); font-variant-numeric:tabular-nums }
  input[type=range] { width:88px }
  .push { margin-left:auto }
  @media(max-width:1100px) { .push { margin-left:0 } }
</style>
