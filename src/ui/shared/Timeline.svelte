<script lang="ts">
  import type {TimelineProps} from './editing'
  let {duration,position,lanes,seek,select}:Omit<TimelineProps,'change'>=$props()
  const timed=$derived(lanes.filter(l=>l.timing!=='unknown'))
  const untimed=$derived(lanes.filter(l=>l.timing==='unknown'))
  let expanded=$state(false)
  let selected=$state(''),selectedRange=$state<number>()
  function inspect(id:string,index?:number){selected=id;selectedRange=index;select(id,index)}
  const scale=$derived(duration&&Number.isFinite(duration)&&duration>0?duration:undefined)
  function stamp(seconds:number){return Math.floor(seconds/60)+':'+Math.floor(seconds%60).toString().padStart(2,'0')}
  function offset(value:number){return Math.max(0,Math.min(100,value/(scale??1)*100))}
</script>
<section aria-label="Shared timeline">
  <header><h3>Timeline</h3><button aria-pressed={expanded} onclick={()=>expanded=!expanded}>{expanded?'Compact':'Expand'}</button></header>
  {#if scale}
    <div class="transport"><input aria-label="Timeline playhead" type="range" min="0" max={scale} step="any" value={Math.min(scale,position)} oninput={e=>seek(e.currentTarget.valueAsNumber)}/><small>{stamp(position)} / {stamp(scale)}</small></div>
    <div class="lanes" class:expanded>
      {#each timed as lane (lane.id)}
        <div class="lane"><button class="label" title={lane.label} onclick={()=>inspect(lane.id)}>{lane.label}</button><div class="track">
          {#each lane.timing==='whole-file'?[{start:0,end:scale}]:lane.intervals as interval,i}
            {#if Number.isFinite(interval.start)&&Number.isFinite(interval.end)&&interval.end>interval.start}
              <button class="range" aria-pressed={selected===lane.id&&selectedRange===(lane.timing==='ranges'?i:undefined)} style:left={offset(interval.start)+'%'} style:width={Math.max(0,offset(interval.end)-offset(interval.start))+'%'} aria-label={lane.label+' '+interval.start+'–'+interval.end+' seconds'} onclick={()=>{seek(interval.start);inspect(lane.id,lane.timing==='ranges'?i:undefined)}} title={lane.label+' · '+interval.start+'–'+interval.end+' s'}>{interval.start}–{interval.end} s</button>
            {/if}
          {/each}<span class="playhead" style:left={offset(position)+'%'}></span></div></div>
      {:else}<p>No timed records.</p>{/each}
    </div>
  {:else}<p>Duration unavailable.</p>{/if}
  {#if untimed.length}<div class="untimed"><small>Unknown timing</small>{#each untimed as lane (lane.id)}<button onclick={()=>inspect(lane.id)}>{lane.label}</button>{/each}</div>{/if}
</section>
<style>
  section{margin:12px 0;border-bottom:1px solid var(--line);padding-bottom:8px;min-width:0}header,.transport,.untimed{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header{justify-content:space-between}h3{margin:0;font-size:14px}.transport input{flex:1;min-width:80px}small,p{color:var(--sub);font-size:12px}.lanes{max-height:180px;overflow:auto;margin:8px 0}.lanes.expanded{max-height:460px}.lane{display:grid;grid-template-columns:minmax(74px,25%) minmax(0,1fr);align-items:center;gap:4px;margin:3px 0}.label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;border:0;padding:0 4px}.track{position:relative;background:var(--raised);height:24px}.track button.range{position:absolute;top:1px;height:22px;min-height:0;min-width:4px;background:var(--accent);color:var(--bg);border-color:var(--accent);padding:0;overflow:hidden;white-space:nowrap;font-size:11px;text-overflow:clip}.track button.range[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:-2px;color:var(--bg);background:var(--accent)}.playhead{position:absolute;top:0;bottom:0;border-left:1px solid var(--ink);pointer-events:none}.untimed button{font-size:12px;max-width:100%;overflow-wrap:anywhere;white-space:normal}
</style>
