<script lang="ts">
  import {assets} from '../../adapters/stash/artwork'
  import {stashTransport} from '../../adapters/stash/taxonomy'
  let {src,alt=''}:{src:string,alt?:string}=$props()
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
<span bind:this={host}>
  {#if failed}Image unavailable
  {:else if url}<img src={url} {alt} onerror={()=>failed=true}/>
  {:else}Loading image…{/if}
</span>
<style>
  span { display:grid; place-items:center; width:100%; aspect-ratio:1; color:var(--sub); font-size:12px }
  img { width:100%; height:100%; min-height:0; object-fit:contain; display:block; aspect-ratio:1 }
</style>
