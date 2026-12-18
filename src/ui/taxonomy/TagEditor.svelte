<script lang="ts">
  import { untrack } from 'svelte'
  import { newExtension,type Tag,type Category,type Edit } from '../../core/taxonomy'
  import {nativeImage,type Upload} from '../../adapters/stash/artwork'
  let upload=$state.raw<Upload>()
  let working=$state(false)
  import Field from '../shared/Field.svelte'
  import Artwork from './Artwork.svelte'
  import Links from './Links.svelte'
  import Signatures from './Signatures.svelte'
  let {tag,categories,instance,review,cancel,primary=null}:{
    tag?:Tag,primary?:string|null,categories:Category[],instance:string,review:(edit:Edit,upload?:Upload)=>void,cancel:string
  }=$props()
  let draft=$state<Tag>(untrack(()=>structuredClone(tag??{
    id:crypto.randomUUID(),stamp:'new',name:'',description:'',parents:[],extension:null
  })))
  let ext=$state(untrack(()=>structuredClone(tag?.extension??{...newExtension(instance,draft.id),primary})))
  const currentImage=$derived(tag && ext.artwork===(tag.extension?.artwork??null)?nativeImage(tag):undefined)
  function preview(event:SubmitEvent) {
    event.preventDefault()
    if(working) return
    const value={...$state.snapshot(draft),extension:$state.snapshot(ext)}
    review(tag?{type:'tags',values:[value]}:{type:'create',value},upload)
  }
</script>

<form onsubmit={preview}>
  {#if tag}<p>Native ID {tag.id} · Definition {tag.extension?.definitionRevision??'not configured'} · {instance}</p>{:else}<p>Creates a new native Stash tag when you save.</p>{/if}
  <div><Field label="Tag name" required bind:value={draft.name}/></div>
  <label>Description<textarea rows="3" value={draft.description??''}
    oninput={e=>draft.description=e.currentTarget.value}></textarea></label>
  <Artwork tag bind:upload bind:working native={currentImage} bind:value={ext.artwork}/>
  <Links {categories} bind:primary={ext.primary} bind:secondary={ext.secondary}/>
  <Signatures bind:values={ext.signatures}/>
  <footer>
    <a href={cancel}>Cancel</a>
    <button data-primary disabled={working}>Review changes</button>
  </footer>
</form>

<style>
  form,label { display:grid; gap:4px; min-width:0 }
  form { max-width:860px; gap:12px; grid-template-columns:minmax(0,1fr) }
  p { color:var(--sub); margin:0; font-size:13px }
  footer { display:flex; gap:16px; justify-content:space-between; align-items:center }
</style>
