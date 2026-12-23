<script lang="ts">
  import {tick} from 'svelte'
  import type {Step} from '../../core/questionnaire'
  import {answerLabel} from '../../core/sceneEdit'

  let {steps,index,select}:{steps:Step[],index:number,select:(i:number)=>void}=$props()
  let track:HTMLDivElement
  let width=$state(0)
  const names:Record<string,string>={roster:'Roster',character:'Character',appearance:'Appearance',relationships:'Relationships',scene:'Scene',soundtrack:'Soundtrack'}

  // Only scroll the strip. Changing questions must not move the page or player.
  $effect(()=>{
    const active=index
    const measured=width
    if(measured) void tick().then(()=>{
      const current=track?.children[active] as HTMLElement|undefined
      if(current) track.scrollLeft=current.offsetLeft-(track.clientWidth-current.offsetWidth)/2
    })
  })

  async function move(event:KeyboardEvent,i:number) {
    if(event.altKey || event.ctrlKey || event.metaKey) return
    const next=event.key==='ArrowRight'?i+1:event.key==='ArrowLeft'?i-1:
      event.key==='Home'?0:event.key==='End'?steps.length-1:undefined
    if(next===undefined) return
    event.preventDefault()
    if(next<0 || next>=steps.length) return
    select(next)
    await tick()
    const target=track.children[next] as HTMLButtonElement
    target?.focus({preventScroll:true})
  }
</script>

<div class="strip">
  <button class="arrow" aria-label="Back" title="Previous question" disabled={!index}
    onclick={()=>select(index-1)}>‹</button>
  <div class="track" role="toolbar" aria-label="Guided steps" bind:this={track} bind:clientWidth={width}>
    {#each steps as item,i (item.key)}
      {@const reviewed=item.answer && item.answer.status!=='unreviewed'}
      {@const label=(names[item.id]??item.prompt??item.id)+' · '+item.label+' · '+answerLabel(item.answer)}
      <button class="step" class:reviewed aria-current={index===i?'step':undefined}
        aria-label={'Step '+(i+1)+' of '+steps.length+' · '+label} title={label}
        tabindex={index===i?0:-1} onclick={()=>select(i)} onkeydown={e=>move(e,i)}>
        <span class="top"><b>{i+1}</b>{names[item.id]??item.prompt??item.id}{#if reviewed}<strong>✓</strong>{/if}</span>
        <span class="subject">{item.entity.type==='scene'?'Scene':item.label}</span>
      </button>
    {/each}
  </div>
  <button class="arrow" aria-label="Forward" title="Next question" disabled={index===steps.length-1}
    onclick={()=>select(index+1)}>›</button>
</div>

<style>
  .strip {display:grid;grid-template-columns:var(--control) minmax(0,1fr) var(--control);gap:4px;margin:8px 0 4px}
  .strip .arrow {font-size:22px;line-height:1;padding:0}
  .track {position:relative;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
  .track::-webkit-scrollbar {display:none}
  .track .step {flex:1 0 max(144px,calc((100% - 8px)/3));text-align:left;padding:5px 8px;
    border:0;border-bottom:3px solid var(--edge)}
  .track .step.reviewed {border-bottom-color:var(--accent)}
  .track .step[aria-current] {background:var(--active);outline:1px solid var(--accent);outline-offset:-1px}
  .step[aria-current] .top, strong {color:var(--accent)}
  .track .step:focus-visible {outline-offset:-3px}
  .top {display:flex;align-items:center;gap:6px;font-weight:600}
  b,.subject {font-size:12px;color:var(--sub)}
  strong {margin-left:auto}
  .subject {display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px}
  @container (max-width:528px) {.track .step {flex-basis:100%}}
</style>
