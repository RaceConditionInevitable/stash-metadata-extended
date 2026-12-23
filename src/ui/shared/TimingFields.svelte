<script lang="ts">
  import {tick} from 'svelte'
  import {timingOf,type Interval} from '../../core/time'
  type Timed={timing?:'unknown'|'whole-file'|'ranges';intervals:Interval[]}
  let {item,duration,position,caption='Timing',addLabel='Add interval',removeLabel='Remove interval',intervalPolicy='optional',selectedRange}:{item:Timed,duration?:number,position?:number,caption?:string,addLabel?:string,removeLabel?:string,intervalPolicy?:'optional'|'required'|'forbidden',selectedRange?:number}=$props()
  let rangesHost=$state<HTMLDivElement>()
  $effect(()=>{
    const index=selectedRange
    if(index===undefined)return
    void tick().then(()=>rangesHost?.querySelector<HTMLInputElement>(`[data-range="${index}"] input`)?.focus())
  })
  function add(){
    const start=item.intervals.at(-1)?.end??(position!==undefined&&position< (duration??Infinity)?position:0)
    item.timing='ranges'
    item.intervals.push({start,end:Math.min(start+1,duration??Infinity)})
  }
  function remove(index:number){
    item.intervals.splice(index,1)
    if(!item.intervals.length)item.timing='unknown'
  }
</script>
{#if intervalPolicy!=='forbidden'}
  <label>{caption}<select aria-label={caption} value={timingOf(item)} onchange={e=>{item.timing=e.currentTarget.value as Timed['timing'];if(item.timing!=='ranges')item.intervals=[]}}>
    <option value="unknown">Unknown</option><option value="whole-file">Whole file</option><option value="ranges">Ranges</option>
  </select></label>
  <div bind:this={rangesHost}>
  {#each item.intervals as range,i}
    <div class="row" data-range={i} class:selected={selectedRange===i}>
      <label>Start (s)<input type="number" min="0" step="any" bind:value={range.start}/></label>
      <label>End (s)<input type="number" min="0" step="any" bind:value={range.end}/></label>
      {#if position!==undefined&&Number.isFinite(position)}<button onclick={()=>range.start=position!}>Start from player</button><button onclick={()=>range.end=position!}>End from player</button>{/if}
      <button onclick={()=>remove(i)}>{removeLabel}</button>
    </div>
  {/each}
  </div>
  <button onclick={add}>{addLabel}</button>
{/if}
<style>
  label{display:grid;gap:4px;margin:6px 0;min-width:0}select,input{width:100%;min-width:0}.row{display:flex;flex-wrap:wrap;gap:6px;align-items:end}.row label{flex:1 1 92px}.row.selected{outline:1px solid var(--accent);outline-offset:2px}
</style>
