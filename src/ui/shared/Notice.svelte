<script lang="ts">
  let {kind,message,retry,dismiss}:{
    kind:'loading'|'empty'|'missing'|'permission'|'error'|'partial'|'success'|'unsaved'|'conflict',
    message:string,retry?:()=>void,dismiss?:()=>void
  } = $props()
  let urgent = $derived(kind==='error' || kind==='conflict')
  const markers = {
    loading:'◷', empty:'–', missing:'?', permission:'!', error:'!',
    partial:'◐', success:'✓', unsaved:'●', conflict:'!'
  } as const
</script>

<div class="smx-notice" data-kind={kind}>
  <span class="smx-notice-marker" aria-hidden="true">{markers[kind]}</span>
  <span class="smx-notice-message" role={urgent?'alert':'status'}>{message}</span>
  {#if retry}<button type="button" class="smx-button--compact" onclick={retry}>Retry</button>{/if}
  {#if dismiss}<button type="button" class="smx-button--compact" onclick={dismiss}>Dismiss</button>{/if}
</div>
