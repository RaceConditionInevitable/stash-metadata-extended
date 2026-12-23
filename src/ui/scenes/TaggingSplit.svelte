<script lang="ts">
  import type {Snippet} from 'svelte'
  let {left,right}:{left:Snippet,right:Snippet}=$props()
  const key='smx.scene.split'
  function initial(){try{const n=Number(localStorage.getItem(key));return n>=35&&n<=65?n:54}catch{return 54}}
  let percent=$state(initial()),container=$state<HTMLDivElement>(),dragging=$state(false)
  function change(n:number){percent=Math.max(35,Math.min(65,n));try{localStorage.setItem(key,String(percent))}catch{/* transient preference */}}
  function pointer(event:PointerEvent){if(!dragging||!container)return;const rect=container.getBoundingClientRect();change((event.clientX-rect.left)/rect.width*100)}
  function keyboard(event:KeyboardEvent){const next=event.key==='ArrowLeft'?percent-2:event.key==='ArrowRight'?percent+2:event.key==='Home'?35:event.key==='End'?65:undefined;if(next!==undefined){event.preventDefault();change(next)}}
</script>
<div class="split" bind:this={container} style:--split={percent/100}>
  <div class="left">{@render left()}</div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (ARIA window splitter with keyboard and pointer resizing.) -->
  <div role="separator" aria-label="Resize player and tagging workspace" aria-orientation="vertical" aria-valuemin={35} aria-valuemax={65} aria-valuenow={Math.round(percent)} tabindex="0" class="splitter" class:dragging onkeydown={keyboard} onpointerdown={e=>{dragging=true;e.currentTarget.setPointerCapture(e.pointerId);pointer(e)}} onpointermove={pointer} onpointerup={()=>dragging=false} onlostpointercapture={()=>dragging=false}></div>
  <div class="right">{@render right()}</div>
</div>
<style>
  .split{display:grid;grid-template-columns:minmax(0,calc((100% - 16px)*var(--split))) 8px minmax(0,1fr);gap:4px;align-items:start;min-width:0}.left,.right{min-width:0}.splitter{width:8px;align-self:stretch;background:var(--line);cursor:col-resize;touch-action:none}.splitter:hover,.splitter:focus-visible,.dragging{background:var(--accent)}
  @media(min-width:1001px) and (min-height:760px){.left{position:sticky;top:calc(var(--bar) + 8px);max-height:calc(100vh - var(--bar) - 16px);overflow-y:auto;overscroll-behavior:contain}}
  @media(max-width:1000px){.split{display:block}.splitter{display:none}.right{margin-top:16px}}
</style>
