<script lang="ts">
  import type {Signature} from '../../core/model'
  import {signatureLabel} from './signatureHelpers'

  let {signatures,selected=$bindable(0),add,panelId='signature-tabpanel'}:{
    signatures:Signature[],selected?:number,add?:()=>void,panelId?:string
  }=$props()
  const labels=$derived.by(()=>{
    const bases=signatures.map((signature,index)=>signatureLabel(signature,index))
    const totals=new Map<string,number>()
    for(const base of bases) totals.set(base,(totals.get(base)??0)+1)
    const seen=new Map<string,number>()
    return bases.map(base=>{
      if((totals.get(base)??0)<2) return base
      const order=(seen.get(base)??0)+1
      seen.set(base,order)
      return `${base} · ${order}`
    })
  })
  function key(event:KeyboardEvent,index:number){
    let next:number|undefined
    if(event.key==='ArrowRight') next=(index+1)%signatures.length
    else if(event.key==='ArrowLeft') next=(index-1+signatures.length)%signatures.length
    else if(event.key==='Home') next=0
    else if(event.key==='End') next=signatures.length-1
    if(next===undefined) return
    event.preventDefault()
    selected=next
    const tabs=(event.currentTarget as HTMLElement).parentElement
    tabs?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus()
  }
</script>

<div class="signature-tabs">
  <div class="tabs" role="tablist" aria-label="Assignment signatures">
    {#each signatures as signature,index (index)}
      <button type="button" role="tab" id={`signature-tab-${index}`} aria-selected={selected===index}
        aria-controls={panelId} tabindex={selected===index?0:-1}
        onclick={()=>selected=index} onkeydown={event=>key(event,index)}>{labels[index]}</button>
    {/each}
  </div>
  {#if add}<button type="button" class="add" onclick={add}>+ Signature</button>{/if}
</div>

<style>
  .signature-tabs{display:flex;align-items:stretch;gap:8px;height:var(--control);min-height:var(--control);
    box-shadow:inset 0 -1px var(--line);margin:8px 0 12px;min-width:0}
  .tabs{display:flex;align-items:stretch;gap:2px;flex:1;min-width:0;overflow-x:auto;overflow-y:hidden}
  .tabs button[role=tab]{height:var(--control);min-height:var(--control);padding:4px 10px;border:0;
    border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--sub);white-space:nowrap}
  .tabs button[role=tab]:hover{color:var(--accent)}
  .tabs button[role=tab][aria-selected=true]{color:var(--accent);border-bottom-color:var(--accent);background:var(--active)}
  .add{height:var(--control);min-height:var(--control);flex:none;align-self:stretch}
</style>
