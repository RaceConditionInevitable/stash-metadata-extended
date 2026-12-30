<script lang="ts">
  import type { Snippet } from 'svelte'
  let {mode='dark',density='compact',children}:{mode?:'light'|'dark',density?:'compact'|'comfortable',children:Snippet} = $props()
</script>

<div class="theme" data-theme={mode} data-density={density}>{@render children()}</div>

<style>
  .theme {
    color-scheme:dark;
    /* Palette — Graphite is the default; light overrides the same semantic roles. */
    --bg:#151719; --panel:#1d2023; --raised:#25292d; --line:#363c42;
    --ink:#e3e6e8; --sub:#969fa8; --accent:#70b9bd; --active:#223438;
    --danger:#d77d79; --success:#80b79d; --warning:#d2ae76; --edge:#67727b;
    --overlay:#080a0c40; --scrim:#080a0c99; --caption:#101315db; --white:#fff;

    /* Typography */
    --text-page:24px; --leading-page:32px;
    --text-section:18px; --leading-section:24px;
    --text-subhead:15px; --leading-subhead:20px;
    --text-body:14px; --leading-body:20px;
    --text-control:13px; --leading-control:18px;
    --text-meta:12px; --leading-meta:16px;
    --text-micro:11px; --leading-micro:14px;
    --weight-regular:400; --weight-medium:500; --weight-semibold:600;

    /* Spacing, shape and density */
    --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-6:24px;
    --radius:2px; --radius-media:0; --border-width:1px;
    --focus-width:2px; --focus-offset:2px;
    --gap:var(--space-3); --margin:var(--space-4);
    --control:32px; --control-mini:28px;

    /* Icons, media and shell geometry */
    --icon-sm:14px; --icon:18px; --icon-lg:24px;
    --ratio-scene:16/9; --ratio-portrait:2/3; --ratio-square:1/1;
    --media-list:64px;
    --rail:56px; --expanded:184px; --context:320px; --bar:44px;

    /* Interaction states */
    --focus-ring:var(--accent);
    --hover-border:var(--accent); --hover-ink:var(--accent); --hover-surface:var(--raised);
    --selected-surface:var(--active); --selected-ink:var(--accent); --selected-border:var(--accent);
    --highlight-surface:var(--active); --highlight-ink:var(--accent);
    --pressed-surface:var(--raised); --pressed-border:var(--accent); --pressed-ink:var(--accent);
    --current-surface:var(--active); --current-border:var(--accent); --current-ink:var(--accent);
    --disabled-opacity:.62;
    --invalid-border:var(--danger); --invalid-ink:var(--danger);
    --accent-surface:color-mix(in srgb,var(--accent) 13%,var(--panel));
    --danger-surface:color-mix(in srgb,var(--danger) 14%,var(--panel));
    --success-surface:color-mix(in srgb,var(--success) 14%,var(--panel));
    --warning-surface:color-mix(in srgb,var(--warning) 14%,var(--panel));

    font:var(--text-body)/var(--leading-body) system-ui,sans-serif;
    background:var(--bg); color:var(--ink);
  }
  .theme[data-theme=light] {
    color-scheme:light;
    --bg:#f4f7fb; --panel:#fff; --raised:#e8eef3; --line:#c5d2df;
    --ink:#192438; --sub:#475970; --accent:#006956; --active:#dbf5ec;
    --danger:#aa2821; --success:#126446; --warning:#864f00; --edge:#687990;
  }
  .theme :global(*) { box-sizing:border-box }
  .theme[data-density=comfortable] { --gap:var(--space-4); --control:36px; }

  /* Native controls and shared control foundations. */
  .theme :global(:is(button,input,select,textarea)) {
    font:inherit; font-size:var(--text-control); line-height:var(--leading-control);
    border:var(--border-width) solid var(--edge); border-radius:var(--radius);
    color:var(--ink); background:var(--panel); padding:4px var(--space-2);
    min-height:var(--control); max-width:100%; min-width:0; accent-color:var(--accent);
  }
  .theme :global(input::placeholder),.theme :global(textarea::placeholder) { color:var(--sub) }
  .theme :global(input:is([type=checkbox],[type=range],[type=radio])) { min-height:0; padding:0; margin:0 }
  .theme :global(button:enabled),.theme :global(select) { cursor:pointer }
  .theme :global(button:enabled:hover),.theme :global(select:enabled:hover) { border-color:var(--hover-border); color:var(--hover-ink) }
  .theme :global(:disabled) { opacity:var(--disabled-opacity); cursor:not-allowed }
  .theme :global(:focus-visible) { outline:var(--focus-width) solid var(--focus-ring); outline-offset:var(--focus-offset) }
  .theme :global(:is(input,select,textarea)[aria-invalid=true]) { border-color:var(--invalid-border) }
  .theme :global(.smx-button--secondary) { background:var(--panel); color:var(--ink); border-color:var(--edge) }
  .theme :global(:is(button[data-primary],.smx-button--primary):enabled),
  .theme :global(.smx-button-link--primary) {
    background:var(--selected-surface); color:var(--selected-ink); border-color:var(--selected-border);
    font-weight:var(--weight-semibold);
  }
  .theme :global(button[aria-pressed=true]:enabled) {
    background:var(--pressed-surface); color:var(--pressed-ink); border-color:var(--pressed-border);
    font-weight:var(--weight-semibold);
  }
  .theme :global(button.smx-button--danger:enabled) {
    color:var(--danger); border-color:var(--danger); background:var(--danger-surface);
  }
  .theme :global(button.smx-button--danger:enabled:hover) {
    color:var(--danger); border-color:var(--danger); background:var(--danger-surface);
  }
  .theme :global(button.smx-button--success:enabled) {
    color:var(--success); border-color:var(--success); background:var(--success-surface);
  }
  .theme :global(button.smx-button--success:enabled:hover) {
    color:var(--success); border-color:var(--success); background:var(--success-surface);
  }
  .theme :global(.smx-button--compact) {
    font-size:var(--text-meta); line-height:var(--leading-meta); padding:3px var(--space-2);
  }
  .theme :global(.smx-icon-button) {
    display:inline-grid; place-items:center; width:var(--control); min-width:var(--control);
    height:var(--control); padding:0; line-height:1; border-color:transparent;
    background:transparent; color:var(--sub);
  }
  .theme :global(.smx-icon-button--compact) { width:var(--control-mini); min-width:var(--control-mini) }
  .theme :global(button.smx-icon-button:enabled:hover) {
    border-color:var(--hover-border); color:var(--hover-ink); background:transparent;
  }
  .theme :global(.smx-button-link) {
    display:inline-flex; align-items:center; justify-content:center; gap:var(--space-1);
    min-height:var(--control); padding:4px var(--space-2);
    border:var(--border-width) solid var(--edge); border-radius:var(--radius);
    background:var(--panel); color:var(--ink); text-decoration:none;
    font-size:var(--text-control); line-height:var(--leading-control); text-align:center;
  }
  .theme :global(.smx-button-link:hover) { border-color:var(--hover-border); color:var(--hover-ink) }
  .theme :global(.smx-action-link) { color:var(--accent); text-decoration:none }
  .theme :global(.smx-action-link:hover) { text-decoration:underline; text-underline-offset:2px }

  /* Typography and heading focus. */
  .theme :global(h1) {
    font-size:var(--text-page); margin:0; line-height:var(--leading-page); font-weight:var(--weight-semibold);
    scroll-margin-top:calc(var(--bar) + var(--space-2));
  }
  .theme :global(h2) {
    font-size:var(--text-section); margin:0; line-height:var(--leading-section); font-weight:var(--weight-semibold);
    scroll-margin-top:calc(var(--bar) + var(--space-2));
  }
  .theme :global(:is(.smx-page-title,.smx-detail-title)) {
    font-size:var(--text-page); line-height:var(--leading-page); font-weight:var(--weight-semibold);
    margin:0; scroll-margin-top:calc(var(--bar) + var(--space-2));
  }
  .theme :global(.smx-section-title) {
    font-size:var(--text-section); line-height:var(--leading-section); font-weight:var(--weight-semibold);
    margin:0; scroll-margin-top:calc(var(--bar) + var(--space-2));
  }
  .theme :global(.smx-subheading) {
    font-size:var(--text-subhead); line-height:var(--leading-subhead);
    font-weight:var(--weight-semibold); margin:0;
  }
  .theme :global(.smx-meta),.theme :global(.smx-hint) {
    color:var(--sub); font-size:var(--text-meta); line-height:var(--leading-meta);
  }
  .theme :global(.smx-numeric) { font-variant-numeric:tabular-nums }
  .theme :global(.smx-eyebrow) {
    color:var(--sub); font-size:var(--text-micro); line-height:var(--leading-micro);
    text-transform:uppercase; letter-spacing:.06em;
  }
  .theme :global(:is(h1,h2,h3,h4)[tabindex="-1"]:focus),
  .theme :global(:is(.smx-page-title,.smx-detail-title,.smx-section-title):focus) {
    outline:none; text-decoration:underline; text-decoration-thickness:var(--focus-width);
    text-decoration-color:var(--accent); text-underline-offset:4px;
  }

  /* Shared layout and form conventions. */
  .theme :global(.smx-page) { padding:var(--margin); display:grid; gap:var(--space-4); min-width:0; overflow-wrap:anywhere }
  .theme :global(.smx-page-head) {
    display:flex; align-items:flex-start; justify-content:space-between;
    gap:var(--space-3); flex-wrap:wrap; min-width:0;
  }
  .theme :global(.smx-title-block) { display:grid; gap:var(--space-1); min-width:0 }
  .theme :global(.smx-title-row) {
    display:flex; align-items:baseline; gap:var(--space-1) var(--space-3); flex-wrap:wrap; min-width:0;
  }
  .theme :global(.smx-section-head) {
    display:flex; align-items:center; gap:var(--space-2) var(--space-3);
    flex-wrap:wrap; min-width:0;
  }
  .theme :global(.smx-toolbar) {
    display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap;
    margin-bottom:var(--space-3); min-width:0;
  }
  .theme :global(.smx-applied) {
    display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap;
    margin-bottom:var(--space-3); min-width:0;
  }
  .theme :global(.smx-pager) {
    display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap;
    margin-top:var(--space-4); color:var(--sub); min-width:0;
  }
  .theme :global(.smx-actions) {
    display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap; min-width:0;
  }
  .theme :global(.smx-section) { display:grid; gap:var(--space-3); min-width:0 }
  .theme :global(.smx-section-divided) {
    border-top:var(--border-width) solid var(--line); padding-top:var(--space-3);
  }
  .theme :global(.smx-panel) {
    background:var(--panel); border:var(--border-width) solid var(--line);
    border-radius:var(--radius); padding:var(--space-3); min-width:0;
  }
  .theme :global(.smx-field) { display:grid; gap:var(--space-1); align-content:start; min-width:0 }
  .theme :global(.smx-label) {
    display:block; color:var(--ink); font-size:var(--text-control);
    line-height:var(--leading-control); font-weight:var(--weight-semibold);
  }
  .theme :global(.smx-field-error) {
    color:var(--danger); font-size:var(--text-meta); line-height:var(--leading-meta);
  }
  .theme :global(.smx-form-row) {
    display:grid; grid-template-columns:minmax(150px,210px) minmax(0,1fr);
    gap:var(--space-2) var(--space-4); align-items:center; min-width:0;
  }
  .theme :global(.smx-check) {
    display:inline-flex; align-items:center; gap:var(--space-2);
    min-height:var(--control); color:var(--ink); cursor:pointer; min-width:0;
  }

  /* Status and feedback. */
  .theme :global(.smx-notice) {
    display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap;
    background:var(--raised); border-inline-start:3px solid var(--sub);
    padding:var(--space-2) var(--space-3); border-radius:var(--radius); color:var(--ink);
  }
  .theme :global(.smx-notice-message) { flex:1 1 10rem; min-width:0; overflow-wrap:anywhere }
  .theme :global(.smx-notice-marker) {
    flex:none; width:1.25em; text-align:center; font-weight:var(--weight-semibold); color:currentColor;
  }
  .theme :global(.smx-notice[data-kind=loading]) { border-color:var(--accent) }
  .theme :global(.smx-notice[data-kind=success]) { border-color:var(--success); color:var(--success) }
  .theme :global(.smx-notice[data-kind=partial]),
  .theme :global(.smx-notice[data-kind=unsaved]),
  .theme :global(.smx-notice[data-kind=conflict]) { border-color:var(--warning); color:var(--warning) }
  .theme :global(.smx-notice[data-kind=error]) { border-color:var(--danger); color:var(--danger) }
  .theme :global(.smx-notice[data-kind=missing]),
  .theme :global(.smx-notice[data-kind=permission]) { border-color:var(--warning); color:var(--warning) }

  /* Disclosure, popup, options and media wells. */
  .theme :global(summary) { cursor:pointer }
  .theme :global(summary::marker) { color:var(--accent) }
  .theme :global(details.smx-disclosure) {
    border-top:var(--border-width) solid var(--line); padding-top:var(--space-2);
  }
  .theme :global(details.smx-disclosure > summary) {
    font-weight:var(--weight-semibold); min-height:24px;
  }
  .theme :global(.smx-popup) {
    background:var(--panel); border:var(--border-width) solid var(--edge);
    border-radius:var(--radius); color:var(--ink);
  }
  .theme :global(.smx-option) {
    display:flex; align-items:center; gap:var(--space-2);
    color:var(--ink); font-size:var(--text-control); line-height:var(--leading-control);
    cursor:pointer;
  }
  .theme :global(.smx-option:not([data-disabled]):not([aria-disabled=true]):hover),
  .theme :global(.smx-option[data-highlighted]) {
    background:var(--highlight-surface); color:var(--highlight-ink);
  }
  .theme :global(.smx-option[data-selected]),
  .theme :global(.smx-option[aria-selected=true]) {
    background:var(--selected-surface); color:var(--selected-ink);
    box-shadow:inset 2px 0 0 var(--selected-border);
  }
  .theme :global(.smx-option[data-disabled]),
  .theme :global(.smx-option[aria-disabled=true]) {
    color:var(--sub); opacity:var(--disabled-opacity); cursor:not-allowed;
  }
  .theme :global(.smx-option-check) { visibility:hidden; color:var(--accent); flex:none }
  .theme :global(.smx-option[data-selected] .smx-option-check),
  .theme :global(.smx-option[aria-selected=true] .smx-option-check) { visibility:visible }
  .theme :global(.smx-media-well) {
    position:relative; display:grid; place-items:center; overflow:hidden; min-width:0; min-height:0;
    background:var(--raised); color:var(--sub); border-radius:var(--radius-media);
    font-size:var(--text-meta); line-height:var(--leading-meta);
  }
  .theme :global(.smx-media-well > :is(img,svg,video)) {
    width:100%; height:100%; min-width:0; min-height:0; object-fit:contain; display:block;
  }
  .theme :global(.smx-media-well > .smx-picture) {
    width:100%; height:100%; aspect-ratio:auto; min-width:0; min-height:0;
  }
  .theme :global(.smx-media-well--scene) { aspect-ratio:var(--ratio-scene) }
  .theme :global(.smx-media-well--portrait) { aspect-ratio:var(--ratio-portrait) }
  .theme :global(.smx-media-well--square) { aspect-ratio:var(--ratio-square) }
  .theme :global(.smx-picture) {
    display:grid; place-items:center; width:100%; min-width:0; overflow:hidden;
    color:var(--sub); font-size:var(--text-meta); line-height:var(--leading-meta);
  }
  .theme :global(.smx-picture > :is(img,svg)) {
    width:100%; height:100%; min-width:0; min-height:0; object-fit:contain; display:block;
  }
  .theme :global(.smx-media-fallback) {
    padding:var(--space-2); text-align:center; color:var(--sub);
    font-size:var(--text-meta); line-height:var(--leading-meta);
  }
  .theme :global(.smx-inspector-art) {
    width:100%; min-width:0; max-width:160px; margin-bottom:var(--space-2);
  }
  .theme :global(.smx-inspector-art--scene) { max-width:220px }
  .theme :global(.smx-inspector-art--portrait) { max-width:128px }
  .theme :global(.smx-inspector-art--square) { max-width:150px }

  /* Breadcrumbs, true tabs and current steps. */
  .theme :global(.smx-breadcrumbs) {
    display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-1) var(--space-2);
    color:var(--sub); font-size:var(--text-meta); line-height:var(--leading-meta);
  }
  .theme :global(.smx-breadcrumbs a) { color:var(--accent); text-decoration:none }
  .theme :global(.smx-breadcrumbs a:hover) { text-decoration:underline }
  .theme :global(.smx-breadcrumbs [aria-current=page]) { color:var(--ink) }
  .theme :global(.smx-tablist) {
    display:flex; align-items:stretch; gap:2px; border-bottom:var(--border-width) solid var(--line);
    min-width:0; overflow-x:auto; overflow-y:hidden;
  }
  .theme :global(.smx-tab) {
    border:0; border-bottom:var(--focus-width) solid transparent; border-radius:0;
    background:transparent; color:var(--sub); white-space:nowrap;
  }
  .theme :global(.smx-tab[aria-selected=true]),
  .theme :global(.smx-tab[aria-current]) {
    color:var(--current-ink); border-bottom-color:var(--current-border);
    background:var(--current-surface); font-weight:var(--weight-semibold);
  }
  .theme :global(.smx-current-step) {
    background:var(--current-surface); border-color:var(--current-border);
  }
  .theme :global(.smx-nav-item) {
    color:var(--sub); text-decoration:none; border-left:3px solid transparent;
  }
  .theme :global(.smx-nav-item:hover) {
    background:var(--hover-surface); color:var(--ink);
  }
  .theme :global(.smx-nav-item[aria-current]) {
    border-left-color:var(--current-border); color:var(--current-ink);
    background:var(--current-surface); font-weight:var(--weight-semibold);
  }

  @media(max-width:700px) {
    .theme :global(.smx-form-row) { grid-template-columns:minmax(0,1fr) }
  }
  @media(max-width:700px),(pointer:coarse) {
    .theme,.theme[data-density=comfortable] { --control:40px; --bar:48px; --gap:var(--space-2) }
  }
</style>
