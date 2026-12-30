<script lang="ts">
  import { tick, type Snippet } from 'svelte'
  type Panel = 'Filters'|'Inspector'
  let {children,filters,inspector,visible=true,expanded=false,inspectorTitle='Inspector'}:
    {children:Snippet,filters?:Snippet,inspector:Snippet,visible?:boolean,expanded?:boolean,inspectorTitle?:string} = $props()
  let width = $state(0)
  let panel = $state<Panel>()
  $effect(()=>{if(!visible) panel=undefined})
  let preferOverlay = $state(false)
  const canDock = $derived(width >= (!filters?1060:panel==='Filters'&&expanded?1100:1480))
  const overlay = $derived(!canDock || preferOverlay)
  let opener:HTMLElement|null = null
  let aside = $state<HTMLElement>()
  const tabbable = 'button:enabled,input:enabled,select:enabled,textarea:enabled,a[href],[tabindex]:not([tabindex="-1"]),[contenteditable="true"]'
  function focusable(root:HTMLElement) {
    return Array.from(root.querySelectorAll<HTMLElement>(tabbable))
      .filter(node => !node.closest('[inert]') && !node.closest('[hidden]') && node.getClientRects().length > 0)
  }
  export async function show(next:Panel) {
    if(!aside?.contains(document.activeElement) && document.activeElement instanceof HTMLElement)
      opener=document.activeElement
    panel=next
    await tick()
    aside?.focus({preventScroll:true})
  }
  export async function close() {
    panel=undefined
    await tick()
    if(opener?.isConnected) opener.focus({preventScroll:true})
  }
  function keyboard(event:KeyboardEvent) {
    if(!panel || aside?.closest("[inert]") || !aside?.getClientRects().length || event.defaultPrevented || document.querySelector('dialog[open]')) return
    if(event.key==='Escape') void close()
    if(overlay && event.key==='Tab' && aside?.contains(document.activeElement)) {
      const controls=focusable(aside)
      const first=controls[0], last=controls.at(-1)
      if(!first || !last) { event.preventDefault(); aside.focus({preventScroll:true}); return }
      const active=document.activeElement
      if((event.shiftKey && (active===first || active===aside)) || (!event.shiftKey && active===last)) {
        event.preventDefault()
        const target=event.shiftKey?last:first
        target.focus()
      }
    }
  }
</script>

<svelte:window onkeydown={keyboard}/>
<div bind:clientWidth={width} class:docked={panel && !overlay} class:expanded={panel==='Filters'&&expanded}>
  <div inert={!!panel && overlay}>{@render children()}</div>
  {#if panel}
    {#if overlay}<button type="button" class="scrim" tabindex="-1" aria-label="Dismiss workspace" onclick={close}></button>{/if}
    <aside aria-label={panel==='Inspector'?inspectorTitle:panel} bind:this={aside} tabindex="-1" data-layout={overlay?'overlay':'docked'}>
      <header>
        <h2 class="smx-subheading">{panel==='Inspector'?inspectorTitle:panel}</h2>
        {#if canDock}<button type="button" onclick={()=>preferOverlay=!preferOverlay}>{overlay?'Dock':'Overlay'}</button>{/if}
        <button type="button" class="smx-icon-button smx-icon-button--compact" aria-label="Close workspace" onclick={close}>✕</button>
      </header>
      {#if filters}<button type="button" class="switch" onclick={()=>show(panel==='Filters'?'Inspector':'Filters')}>
        {panel==='Filters'?'Show inspector':'Show filters'} →
      </button>{/if}
      {#if panel==='Filters'&&filters}{@render filters()}{:else}{@render inspector()}{/if}
    </aside>
  {/if}
</div>

<style>
  .docked { padding-right:var(--workspace-width,var(--context)) }
  .expanded {--workspace-width:580px}
  aside { position:fixed; inset:var(--bar) 0 0 auto; width:min(100%,var(--workspace-width,var(--context))); z-index:4;
    background:var(--panel); border-left:var(--border-width) solid var(--line); overflow-y:auto; overscroll-behavior:contain;
    font-size:var(--text-control); line-height:var(--leading-body); padding:var(--space-3); outline-offset:-2px }
  header { display:flex; gap:var(--space-2); align-items:center; padding-bottom:var(--space-3); border-bottom:var(--border-width) solid var(--line) }
  header h2 { margin-right:auto }
  aside .switch { margin:var(--space-2) 0 var(--space-4); border:none; color:var(--accent); padding-left:0 }
  div > button.scrim { position:fixed; inset:var(--bar) 0 0; width:100%; z-index:3; border:none; background:var(--overlay) }
  @media(max-width:1059px){.docked{padding-right:0}}
</style>
