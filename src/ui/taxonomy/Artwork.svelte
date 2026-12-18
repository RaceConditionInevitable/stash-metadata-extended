<script lang="ts">
  import { catalog,image } from './catalog'
  import {decodeFile,normalize} from './upload'
  import { png,type Upload } from '../../adapters/stash/artwork'
  import Picture from './Picture.svelte'
  let {value=$bindable(),upload=$bindable(),native,tag=false,working=$bindable(false)}:{
    value:string|null,upload?:Upload,native?:string,tag?:boolean,working?:boolean
  }=$props()
  let chooser:HTMLInputElement
  let error=$state('')
  const preview=$derived(upload?png+upload.data:native??image(value))
  async function prepare(file?:File,icon?:string){
    error=''
    working=true
    try {
      if(icon) chooser.value=''
      let source:ImageBitmap|HTMLImageElement
      if(file) source=await decodeFile(file)
      else {
        const img=new Image()
        img.src=image(icon)!
        await img.decode()
        source=img
      }
      upload=await normalize(source)
      value=upload.key
    } catch(e) {
      chooser.value=''
      error=e instanceof Error && !(e instanceof DOMException)?e.message:'Cannot decode this image.'
    } finally {working=false}
  }
</script>

<fieldset disabled={working}>
  <legend>Artwork</legend>
  {#if preview}<div class="preview"><Picture src={preview} alt="Artwork preview"/></div>{/if}
  <label>Choose image
    <input bind:this={chooser} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onchange={e=>{
      const file=e.currentTarget.files?.[0]
      if(file) void prepare(file)
    }}/>
  </label>
  <small>PNG, JPEG, WebP or GIF up to 10 MB · simple static SVG up to 1 MB · saved as a still PNG up to 1024 px</small>
  {#if tag}<small>Saving a new image also updates Classic Stash.</small>{/if}
  <details>
    <summary>Built-in icons</summary>
    <label>Choose icon
      <select value="" onchange={e=>{
        const key=e.currentTarget.value
        e.currentTarget.value=''
        if(!key) return
        if(tag) void prepare(undefined,key)
        else {chooser.value='';value=key;upload=undefined;error=''}
      }}>
        <option value="">Select an icon</option>
        {#each catalog as row (row.key)}
          <option value={row.key}>{row.displayName} · {row.key}</option>
        {/each}
      </select>
    </label>
  </details>
  {#if tag && value && !value.startsWith('png:')}
    <button type="button" onclick={()=>prepare(undefined,value!)}>Apply icon to Classic Stash</button>
  {/if}
  {#if value}<button type="button" onclick={()=>{chooser.value='';value=null;upload=undefined;error=''}}>Remove artwork</button>{/if}
  {#if working}<small role="status">Preparing image…</small>{/if}
  {#if error}<small role="alert">{error}</small>{/if}
</fieldset>
<style>
  fieldset,label { display:grid; gap:6px; min-width:0 }
  fieldset { margin:0; padding:12px; border:1px solid var(--line); grid-template-columns:minmax(0,1fr) }
  input,select { width:100%; min-width:0 }
  input { height:auto }
  button { justify-self:start }
  summary { color:var(--accent); cursor:pointer }
  small { color:var(--sub) }
  [role=alert] { color:var(--danger) }
  .preview { width:112px; height:112px }
</style>
