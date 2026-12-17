<script lang="ts">
  let {label,icon,pressed,disabled,toggle}:{
    label:string,icon?:string,pressed?:boolean,disabled?:boolean,toggle?:()=>void
  } = $props()
</script>

{#if toggle}
  <button type="button" class="chip" aria-pressed={!!pressed} {disabled} onclick={toggle}>
    <span aria-hidden="true">{pressed?'✓':'+'}</span> {label}
  </button>
{:else}
  <span class="chip">{#if icon?.startsWith("data:image/svg+xml,")}<img src={icon} width="20" height="20" alt=""/>{/if}{label}</span>
{/if}

<style>
  .chip { display:inline-flex; align-items:center; gap:4px; border-radius:var(--radius); font-size:12px; overflow-wrap:anywhere }
  span.chip { padding:2px 6px 2px 2px; background:var(--raised); border:1px solid var(--line); color:var(--ink) }
  button.chip[aria-pressed=true] { background:var(--active); color:var(--accent); border-color:currentColor }
</style>
