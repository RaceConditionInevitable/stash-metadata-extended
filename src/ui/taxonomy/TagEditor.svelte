<script lang="ts">
  import { untrack } from 'svelte'
  import { newExtension,type Tag,type Category,type Edit } from '../../core/taxonomy'
  import Field from '../shared/Field.svelte'
  import Artwork from './Artwork.svelte'
  import Links from './Links.svelte'
  import Signatures from './Signatures.svelte'
  let {tag,categories,instance,review,cancel}:{
    tag:Tag,categories:Category[],instance:string,review:(edit:Edit)=>void,cancel:string
  }=$props()
  let draft=$state(untrack(()=>structuredClone(tag)))
  let ext=$state(untrack(()=>structuredClone(tag.extension??newExtension(instance,tag.id))))
  function preview(event:SubmitEvent) {
    event.preventDefault()
    review({type:'tags',values:[{...$state.snapshot(draft),extension:$state.snapshot(ext)}]})
  }
</script>

<form onsubmit={preview}>
  <p>Native ID {tag.id} · Definition {tag.extension?.definitionRevision??'not configured'} · {instance}</p>
  <div><Field label="Tag name" required bind:value={draft.name}/></div>
  <label>Description<textarea rows="3" value={draft.description??''}
    oninput={e=>draft.description=e.currentTarget.value}></textarea></label>
  <Artwork mapping bind:value={ext.catalogKey}/>
  <p>Choose the exact original path for this instance. Matching names alone do not assign a mapping.</p>
  <Artwork bind:value={ext.artwork}/>
  <Links {categories} bind:primary={ext.primary} bind:secondary={ext.secondary}/>
  <Signatures bind:values={ext.signatures}/>
  <footer>
    <a href={cancel}>Cancel</a>
    <button data-primary>Review changes</button>
  </footer>
</form>

<style>
  form,label { display:grid; gap:4px; min-width:0 }
  form { max-width:860px; gap:12px; grid-template-columns:minmax(0,1fr) }
  p { color:var(--sub); margin:0; font-size:13px }
  footer { display:flex; gap:16px; justify-content:space-between; align-items:center }
</style>
