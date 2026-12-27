<script lang="ts">
  import type { Snippet } from 'svelte'
  let {mode='dark',density='compact',children}:{mode?:'light'|'dark',density?:'compact'|'comfortable',children:Snippet} = $props()
</script>

<div class="theme" data-theme={mode} data-density={density}>{@render children()}</div>

<style>
  .theme {
    color-scheme:dark;
    --bg:#151719; --panel:#1d2023; --raised:#25292d; --line:#363c42;
    --ink:#e3e6e8; --sub:#969fa8; --accent:#70b9bd; --active:#223438;
    --danger:#d77d79; --success:#80b79d; --warning:#d2ae76; --edge:#67727b;
    --overlay:#080a0c40; --scrim:#080a0c99; --caption:#101315db; --white:#fff;
    --radius:2px; --gap:12px; --margin:16px; --control:32px;
    --rail:56px; --expanded:184px; --context:320px; --bar:44px;
    font:14px/1.4 system-ui,sans-serif; background:var(--bg); color:var(--ink);
  }
  .theme[data-theme=light] {
    color-scheme:light;
    --bg:#f4f7fb; --panel:#fff; --raised:#e8eef3; --line:#c5d2df;
    --ink:#192438; --sub:#475970; --accent:#006956; --active:#dbf5ec;
    --danger:#aa2821; --success:#126446; --warning:#864f00; --edge:#687990;
  }
  .theme :global(*) { box-sizing:border-box }
  .theme[data-density=comfortable] { --gap:16px; --control:36px }
  .theme :global(:is(button,input,select,textarea)) {
    font:inherit; font-size:13px; border:1px solid var(--edge); border-radius:var(--radius);
    color:var(--ink); background:var(--panel); padding:4px 8px; min-height:var(--control);
    max-width:100%; min-width:0; accent-color:var(--accent);
  }
  .theme :global(input::placeholder) { color:var(--sub) }
  .theme :global(input:is([type=checkbox],[type=range])) { min-height:0; padding:0; margin:0 }
  .theme :global(button:enabled),.theme :global(select) { cursor:pointer }
  .theme :global(button:enabled:hover) { border-color:var(--accent); color:var(--accent) }
  .theme :global(button:is([data-primary],[aria-pressed=true]):enabled) {
    background:var(--active); color:var(--accent); border-color:var(--accent)
  }
  .theme :global(:disabled) { opacity:.62; cursor:not-allowed }
  .theme :global(:focus-visible) { outline:2px solid var(--accent); outline-offset:2px }
  .theme :global(h1) { font-size:24px; margin:0; line-height:32px }
  .theme :global(h2) { font-size:18px; margin:0 }
  @media(max-width:700px),(pointer:coarse) {
    .theme,.theme[data-density=comfortable] { --control:40px; --bar:48px; --gap:8px }
  }
</style>
