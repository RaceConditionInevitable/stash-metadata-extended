<script lang="ts">
  let {kind,message,retry,dismiss}:{
    kind:'loading'|'empty'|'missing'|'permission'|'error'|'partial'|'success'|'unsaved'|'conflict',
    message:string,retry?:()=>void,dismiss?:()=>void
  } = $props()
  let urgent = $derived(kind==='error' || kind==='conflict')
</script>

<div class:urgent data-kind={kind}>
  <span role={urgent?'alert':'status'}>{message}</span>
  {#if retry}<button type="button" onclick={retry}>Retry</button>{/if}
  {#if dismiss}<button type="button" onclick={dismiss}>Dismiss</button>{/if}
</div>

<style>
  div { display:flex; align-items:center; gap:8px; flex-wrap:wrap; background:var(--raised);
    border-inline-start:3px solid var(--sub); padding:8px 12px; border-radius:var(--radius) }
  span { flex:1 1 10rem }
  .urgent { border-color:var(--danger); color:var(--danger) }
  [data-kind=success] { color:var(--success); border-color:currentColor }
  [data-kind=conflict],[data-kind=unsaved] { border-color:var(--warning); color:var(--warning) }
  [data-kind=loading] span::before { content:'◷  ' }
</style>
