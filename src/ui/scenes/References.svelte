<script lang="ts">
  import type {Character,Appearance} from '../../core/model'
  import {png,type Upload} from '../../adapters/stash/artwork'
  import {normalize} from '../taxonomy/upload'
  import Picture from '../taxonomy/Picture.svelte'
  import Notice from '../shared/Notice.svelte'

  let {item,video,uploads,editing,add,remove,working}:{
    item:Character|Appearance,video?:HTMLVideoElement,uploads:Upload[],editing:boolean,
    add:(ref:{timestamp:number,assetId?:string},file?:Upload)=>void,remove:(i:number,keep:boolean)=>void,
    working:(busy:boolean)=>void
  }=$props()
  let message=$state('')
  let time=$state<number>()
  function timestamp(){
    const value=time??video?.currentTime
    if(value===undefined || !Number.isFinite(value) || value<0) {
      message='Enter a timestamp in seconds.'
      return
    }
    message=''
    add({timestamp:value})
    time=undefined
  }
  async function capture(){
    const frame=video
    time=frame?.currentTime
    working(true)
    try{
      if(!frame || frame.readyState<2 || frame.seeking || !frame.videoWidth) throw Error()
      frame.pause()
      const timestamp=frame.currentTime
      const file=await normalize(await createImageBitmap(frame))
      add({timestamp,assetId:file.key},file)
      message=''
      time=undefined
    } catch {
      message='Frame unavailable. Play the file first or add a timestamp instead.'
    } finally {working(false)}
  }
</script>

{#if item.references?.length}
  <div class="refs">
    {#each item.references as ref,i}
      {@const staged=uploads.find(u=>u.key===ref.assetId)}
      <figure>
        <div class="ref-frame smx-media-well">
          {#if ref.assetId}
            {#if staged}<img src={png+staged.data} alt={'Draft frame for '+item.label}/>
            {:else if /^png:[a-f0-9]{64}$/.test(ref.assetId)}
              <Picture src={ref.assetId} alt={'Saved frame for '+item.label}/>
            {:else}<span class="smx-media-fallback">Unknown image reference</span>{/if}
          {:else}<span class="smx-media-fallback">No frame</span>{/if}
        </div>
        <figcaption>
          {#if ref.timestamp!==undefined}
            {#if !editing && !video}
              <span>{ref.timestamp.toFixed(2)} s</span>
            {:else}
              <button disabled={!video} onclick={()=>{if(video) video.currentTime=ref.timestamp!}}>{ref.timestamp.toFixed(2)} s</button>
            {/if}
          {/if}
          {#if editing}
            {#if ref.assetId && ref.timestamp!==undefined}
              <button onclick={()=>remove(i,true)}>Keep timestamp only</button>
            {/if}
            <button onclick={()=>remove(i,false)}>Remove reference</button>
          {/if}
        </figcaption>
      </figure>
    {/each}
  </div>
{/if}
{#if editing}
  <div class="actions">
    <button onclick={capture}>Capture frame</button>
    <input type="number" step="any" min="0" placeholder="Player time" aria-label="Timestamp in seconds" bind:value={time}/>
    <button onclick={timestamp}>Add timestamp</button>
  </div>
  {#if message}<Notice kind="missing" {message}/>{/if}
{/if}
<style>
  .refs,.actions,figcaption {display:flex;align-items:center;gap:var(--space-2);flex-wrap:wrap;margin:var(--space-2) 0}
  figure {margin:0;width:min(100%,200px);display:grid;gap:var(--space-1);min-width:0}
  .ref-frame {width:100%;aspect-ratio:16/9;border:var(--border-width) solid var(--line)}
  input {width:112px;max-width:100%}
</style>
