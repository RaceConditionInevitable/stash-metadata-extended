<script lang="ts">
  import type {Snippet} from 'svelte'
  import type {Signature} from '../../core/model'
  import Tabs from '../shared/Tabs.svelte'
  import {signatureLabel} from './signatureHelpers'

  let {signatures,selected=$bindable(0),add,panel}:{
    signatures:Signature[],selected?:number,add?:()=>void,panel:Snippet<[number]>
  }=$props()
  let tabs=$state<Tabs>()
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
  const items=$derived(signatures.map((_,index)=>({value:String(index),label:labels[index]})))
  const active=$derived(signatures.length?String(Math.min(Math.max(0,Math.trunc(selected)),signatures.length-1)):'')
  function change(value:string){
    const index=Number(value)
    if(Number.isInteger(index)&&index>=0&&index<signatures.length&&index!==selected) selected=index
  }
  export function focusActive(){tabs?.focusActive()}
</script>

{#snippet addAction()}
  <button type="button" class="add" onclick={()=>add?.()}>+ Signature</button>
{/snippet}
{#snippet tabPanel(value:string)}
  <div class="tab-content">{@render panel(Number(value))}</div>
{/snippet}

<div class="signature-tabs">
  {#if !signatures.length}
    <div class="empty">
      <p class="smx-hint">No assignment signatures configured.</p>
      {#if add}<button type="button" class="add" onclick={()=>add?.()}>+ Signature</button>{/if}
    </div>
  {:else}
    <Tabs bind:this={tabs} label="Assignment signatures" {items} value={active} onChange={change}
      panel={tabPanel} actions={add ? addAction : undefined}/>
  {/if}
</div>

<style>
  .signature-tabs {margin:var(--space-2) 0 var(--space-3);min-width:0}
  .empty {display:flex;align-items:center;gap:var(--space-2);flex-wrap:wrap;min-width:0}
  .empty p {margin:0}
  .add {height:var(--control);min-height:var(--control);flex:none}
  .tab-content {min-width:0}
</style>
