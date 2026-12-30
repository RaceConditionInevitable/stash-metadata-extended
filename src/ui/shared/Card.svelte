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

<article data-kind={variant} class:list class:selected>
  {#snippet content()}
    <span class="picture smx-media-well">
      {#if source && source !== failed}
        <img src={source} alt="" loading="lazy" onerror={()=>failed=source ?? ''} />
      {:else if art}
        {@render art()}
      {:else}
        <span>No image</span>
      {/if}
      {#if duration && !list}<time>{duration}</time>{/if}
      {#if badge}<span class="badge" id={badgeId}>{badge}</span>{/if}
    </span>
    <span class="copy">
      <b {title}>{title}</b>
      {#if meta}<small id={metaId} title={meta}>{list && duration ? duration+' · ' : ''}{meta}</small>{/if}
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
  article { --ratio:var(--ratio-square); position:relative; min-width:0 }
  [data-kind=scene],[data-kind=media] { --ratio:var(--ratio-scene) }
  [data-kind=character],[data-kind=unknown],[data-kind=entity] { --ratio:var(--ratio-portrait) }
  article .item,article[data-kind=scene] button.item,article[data-kind=character] button.item,article button.item[aria-pressed]:enabled {
    padding:0; border:0; border-radius:0; width:100%; display:block; text-align:left;
    background:none; color:var(--ink); text-decoration:none; font-size:14px
  }
  .picture { aspect-ratio:var(--ratio) }
  .picture :global(:is(svg,img)) { position:absolute; inset:0; width:100%; height:100%; object-fit:contain }
  .badge {position:absolute;top:4px;right:4px;max-width:calc(100% - 8px);padding:2px 5px;background:var(--caption);color:var(--white);font-size:11px;font-weight:600;white-space:normal;overflow-wrap:anywhere}
  time,.mark,article button.check { position:absolute; color:var(--white); background:var(--caption); font-size:12px;
    font-variant-numeric:tabular-nums; padding:2px 6px }
  time { right:6px; bottom:6px }
  .mark,article button.check { top:4px; left:4px; min-width:28px; min-height:28px; font-size:16px; text-align:center }
  article button.check[aria-pressed=true]:enabled { background:var(--caption); color:var(--white); border-color:transparent }
  .mark { pointer-events:none; background:var(--accent); color:var(--bg) }
  .copy { display:block; min-width:0; padding-top:4px }
  b,small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
  b { font-weight:600 }
  small,.description { font-size:12px; color:var(--sub) }
  .description { display:-webkit-box; line-clamp:2; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden }
  .selected .picture,article:has(.item:is(a,button):hover) .picture { outline:2px solid var(--accent); outline-offset:-2px }
  .selected b,.item:hover b { color:var(--accent) }
  article.list .item,article.list[data-kind=scene] button.item,article.list[data-kind=character] button.item { display:flex; align-items:center; gap:12px; border-bottom:1px solid var(--line); padding:4px 0 }
  .list .picture { height:var(--media-list); flex:none }
  .list .copy { padding:0 }
  @media(hover:hover) { article:not(:hover,:focus-within,.selected) .check { opacity:0 } }
  @media(pointer:coarse) { article button.check { min-height:40px; min-width:40px } }
</style>
