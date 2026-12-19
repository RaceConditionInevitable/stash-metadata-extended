<script lang="ts">
  import Notice from '../shared/Notice.svelte'
  let {src,poster,video=$bindable()}:{video?:HTMLVideoElement,src?:string,poster?:string}=$props()
  let failed=$state(false)
  function release(node:HTMLVideoElement) {
    return {destroy(){
      node.pause()
      node.removeAttribute('src')
      node.load()
    }}
  }
</script>
{#if !src || failed}
  <Notice kind="missing" message="Stream unavailable. Check your sign-in or try Classic Stash."
    retry={src?()=>failed=false:undefined}/>
{:else}
    <!-- svelte-ignore a11y_media_has_caption (Native library files may have no caption track.) -->
    <video bind:this={video} use:release {src} {poster} aria-label="Scene player" controls playsinline
      preload="none" onerror={()=>failed=true}></video>
{/if}
<style>
  video {display:block;width:100%;aspect-ratio:16/9;max-height:68vh;background:var(--raised);object-fit:contain}
</style>
