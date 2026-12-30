<script lang="ts">
  import { Tabs } from 'bits-ui'
  import { tick, type Snippet } from 'svelte'

  type TabItem = { value: string; label: string; disabled?: boolean }

  let {label,items,value,onChange,panel,actions}:{
    label:string
    items:readonly TabItem[]
    value:string
    onChange:(value:string)=>void
    panel:Snippet<[string]>
    actions?:Snippet
  }=$props()

  let list=$state<HTMLElement|null>(null)

  export function focusActive(){
    if(!list?.isConnected) return false
    const active=list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if(!active) return false
    active.focus()
    return document.activeElement===active
  }

  function change(next:string){
    if(next!==value) onChange(next)
  }
  function reveal(event:FocusEvent){
    const target=event.target
    if(!(target instanceof HTMLElement)||target.getAttribute('role')!=='tab'||!list) return
    void tick().then(()=>{
      if(!list?.isConnected||!target.isConnected) return
      const rect=target.getBoundingClientRect(), view=list.getBoundingClientRect()
      if(rect.width>=view.width-4){
        if(rect.left<view.left||rect.right>view.right) list.scrollLeft+=rect.left-view.left
      } else if(rect.left<view.left) list.scrollLeft-=view.left-rect.left+2
      else if(rect.right>view.right) list.scrollLeft+=rect.right-view.right+2
    })
  }
</script>

<Tabs.Root bind:value={() => value, change} orientation="horizontal" loop activationMode="automatic">
  <div class="tab-row">
    <Tabs.List bind:ref={list} class="smx-tablist tabs" aria-label={label} onfocusin={reveal}>
      {#each items as item (item.value)}
        <Tabs.Trigger class="smx-tab" value={item.value} disabled={item.disabled}>{item.label}</Tabs.Trigger>
      {/each}
    </Tabs.List>
    {#if actions}<div class="tab-actions">{@render actions()}</div>{/if}
  </div>
  {#each items as item (item.value)}
    <Tabs.Content value={item.value} class="tab-panel">
      {#if item.value === value}{@render panel(item.value)}{/if}
    </Tabs.Content>
  {/each}
</Tabs.Root>

<style>
  .tab-row {display:flex;align-items:flex-start;gap:var(--space-2);
    min-height:var(--control);min-width:0}
  .tab-row :global(.smx-tablist) {flex:1;min-width:0;padding-inline-end:var(--space-1)}
  .tab-row :global(.smx-tablist button[role=tab]) {flex:none;max-width:min(100%,24rem);height:auto;
    min-height:var(--control);padding:4px 10px;white-space:normal;overflow-wrap:anywhere}
  .tab-row :global(.smx-tablist button[role=tab]:focus-visible) {outline-offset:-2px}
  .tab-actions {display:flex;flex:none;align-items:flex-start;min-width:0}
</style>
