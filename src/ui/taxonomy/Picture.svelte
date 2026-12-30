<script lang="ts">
  import Cover from '../shared/Cover.svelte'
  import type {CoverKind} from '../shared/covers'
  import {assets} from '../../adapters/stash/artwork'
  import {stashTransport} from '../../adapters/stash/taxonomy'
  let {src='',alt='',fallback}:{src?:string,alt?:string,fallback?:{kind:CoverKind,id:string}}=$props()
  let host:HTMLSpanElement
  let loaded=$state('')
  let failed=$state(false)
  $effect(()=>{
    const key=src
    failed=false
    loaded=''
    if(!key.startsWith('png:')) return
    const controller=new AbortController()
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting)) return
      observer.disconnect()
      assets(stashTransport(controller.signal)).get(key).then(url=>{
        if(!controller.signal.aborted) loaded=url
      }).catch(()=>{if(!controller.signal.aborted) failed=true})
    })
    observer.observe(host)
    return ()=>{observer.disconnect();controller.abort()}
  })
  const url=$derived(src.startsWith('png:')?loaded:src)
</script>
<span class="smx-picture" bind:this={host}>
  {#if (!src || failed) && fallback}
    <Cover {...fallback}/>
  {:else if failed || !src}
    <span class="smx-media-fallback">Image unavailable</span>
  {:else if url}<img src={url} {alt} onerror={()=>failed=true}/>
  {:else}<span class="smx-media-fallback">Loading image…</span>{/if}
</span>
<style>
  .smx-picture { aspect-ratio:var(--ratio-square) }
  .smx-picture > img { width:100%; height:100%; min-height:0; object-fit:contain; display:block }
</style>
