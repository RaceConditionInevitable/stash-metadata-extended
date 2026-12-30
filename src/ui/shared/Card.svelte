<script lang="ts">
  import type { Kind } from './media'
  import type { Snippet } from 'svelte'
  let {variant,title,meta,href,image,art,open,select,selected=false,current=false,list=false,duration,description,badge,actionLabel}:{
    variant:'media'|'entity'|Kind,
    title:string,meta:string,href?:string,image?:string,art?:Snippet,open?:(event:MouseEvent)=>void,
    select?:()=>void,selected?:boolean,current?:boolean,list?:boolean,duration?:string,description?:string,badge?:string,actionLabel?:string
  } = $props()
  const metaId=$props.id()
  const badgeId=metaId+'-badge'
  const describedBy=$derived([meta?metaId:undefined,badge?badgeId:undefined].filter(Boolean).join(' ')||undefined)
  const wellClass=$derived(
    variant==='scene'||variant==='media'?'smx-media-well--scene':
    variant==='character'||variant==='unknown'||variant==='entity'?'smx-media-well--portrait':
    'smx-media-well--square')
  let failed = $state('')
  function local(value?:string) {
    if (!value) return
    try {
      const url = new URL(value,location.href)
      if (url.origin === location.origin && /^https?:$/.test(url.protocol) &&
          !url.username && !url.password) return url.href
    } catch { return }
  }
  let source = $derived(local(image))
</script>

<article data-kind={variant} class:list class:selected class:current>
  {#snippet content()}
    <span class="picture smx-media-well {wellClass}">
      {#if source && source !== failed}
        <img src={source} alt="" loading="lazy" onerror={()=>failed=source ?? ''} />
      {:else if art}
        {@render art()}
      {:else}
        <span class="smx-media-fallback">No image</span>
      {/if}
      {#if duration && !list}<time>{duration}</time>{/if}
      {#if badge && !list}<span class="badge" id={badgeId}>{badge}</span>{/if}
    </span>
    <span class="copy">
      <b {title}>{title}</b>
      {#if meta}<small id={metaId} title={meta}>{list && duration ? duration+' · ' : ''}{meta}</small>{/if}
      {#if badge && list}<span class="badge list-badge" id={badgeId}>{badge}</span>{/if}
      {#if description}<span class="description">{description}</span>{/if}
    </span>
  {/snippet}
  {#if href}
    <a class="item" href={href.startsWith('#') ? href : undefined} aria-label={actionLabel??title} title={actionLabel} aria-describedby={describedBy} aria-current={current?'true':undefined} onclick={open}>{@render content()}</a>
  {:else if open || select}
    <button class="item" aria-label={actionLabel??title} title={actionLabel} aria-describedby={describedBy} aria-current={current?'true':undefined} aria-pressed={open?undefined:selected} onclick={open ?? select}>{@render content()}</button>
  {:else}
    <div class="item">{@render content()}</div>
  {/if}
  {#if select && (open || href)}
    <button class="check" aria-pressed={selected} aria-label={'Select '+title} aria-describedby={describedBy} onclick={select}>{selected?'✓':'+'}</button>
  {:else if selected}
    <span class="mark" aria-hidden="true">✓</span>
  {/if}
</article>

<style>
  article { position:relative; min-width:0 }
  article .item,article button.item,article button.item[aria-pressed]:enabled {
    padding:0; border:0; border-radius:0; width:100%; display:block; text-align:left;
    background:none; color:var(--ink); text-decoration:none;
    font-size:var(--text-body); line-height:var(--leading-body);
  }
  .item:focus-visible { outline-offset:var(--focus-offset) }
  .badge {position:absolute;top:var(--space-1);right:var(--space-1);max-width:calc(100% - 8px);padding:2px 5px;background:var(--caption);color:var(--white);font-size:var(--text-micro);line-height:var(--leading-micro);font-weight:var(--weight-semibold);white-space:normal;overflow-wrap:anywhere}
  time,.mark,article button.check { position:absolute; color:var(--white); background:var(--caption); font-size:var(--text-meta); line-height:var(--leading-meta);
    font-variant-numeric:tabular-nums; padding:2px 6px }
  time { right:6px; bottom:6px }
  .mark,article button.check { top:var(--space-1); left:var(--space-1); min-width:28px; min-height:28px; font-size:16px; text-align:center }
  article button.check[aria-pressed=true]:enabled { background:var(--selected-border); color:var(--bg); border-color:transparent }
  .mark { pointer-events:none; background:var(--selected-border); color:var(--bg) }
  .copy { display:block; min-width:0; padding-top:var(--space-1) }
  b,small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
  b { font-weight:var(--weight-semibold) }
  small,.description { font-size:var(--text-meta); line-height:var(--leading-meta); color:var(--sub) }
  .description { display:-webkit-box; line-clamp:2; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden }
  .list-badge { display:inline-block; margin-top:2px; padding:1px 4px; background:var(--raised); border:var(--border-width) solid var(--line); color:var(--sub); font-size:var(--text-micro); line-height:var(--leading-micro); }
  .selected .picture,article:has(.item:is(a,button):hover) .picture { outline:2px solid var(--selected-border); outline-offset:-2px }
  article:has(.item:is(a,button):hover) .picture { outline-color:var(--hover-border) }
  .selected b,.selected .item b { color:var(--selected-ink) }
  .item:hover b { color:var(--hover-ink) }
  article.list .item,article.list button.item,article.list button.item[aria-pressed]:enabled { display:flex; align-items:center; gap:var(--space-3); border-bottom:var(--border-width) solid var(--line); padding:var(--space-1) 0 }
  article.list:has(.item:is(a,button):hover) .item { background:var(--hover-surface) }
  article.list.selected .item { background:var(--selected-surface) }
  .list .picture { height:var(--media-list); width:auto; flex:none }
  .list .copy { padding:0; min-width:0; flex:1 }
  .list .description { -webkit-line-clamp:1; line-clamp:1 }
  @media(hover:hover) { article:not(:hover,:focus-within,.selected) .check { opacity:0 } }
  @media(max-width:700px),(pointer:coarse) { article button.check { min-height:40px; min-width:40px } }
</style>
