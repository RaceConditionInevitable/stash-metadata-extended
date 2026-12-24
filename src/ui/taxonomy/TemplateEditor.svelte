<script lang="ts">
  import type {Snippet} from 'svelte'
  import {descriptionProblems} from '../../core/relationships'

  let {label,value='',tokens,roles,perspective=false,change,preview,controls,fallback,readonly=false}:
    {label:string,value?:string,tokens:{label:string;token:string}[],roles:ReadonlySet<string>,perspective?:boolean,
      change:(value:string)=>void,preview:string,controls?:Snippet,fallback?:string,readonly?:boolean}=$props()
  const id=$props.id()
  const problems=$derived(descriptionProblems(value,roles,perspective))
  let field=$state<HTMLTextAreaElement>()
  function insert(token:string){
    if(!field)return
    const from=field.selectionStart,to=field.selectionEnd
    const text=field.value.slice(0,from)+token+field.value.slice(to)
    field.value=text
    change(text)
    field.focus()
    field.setSelectionRange(from+token.length,from+token.length)
  }
</script>
<section>
  {#if readonly}
    <div class="row"><strong class="field-label">{label}</strong></div>
    {#if value}<p class="template">{value}</p>{/if}
  {:else}
    <div class="row"><label for={id}>{label}</label>{@render controls?.()}</div>
    <div class="tokens" aria-label={'Placeholders for '+label}>
      {#each tokens as token}<button type="button" title={token.token} aria-label={'Insert '+token.label+' in '+label} onclick={()=>insert(token.token)}>{token.label}</button>{/each}
    </div>
    <textarea {id} rows="1" bind:this={field} {value} placeholder={fallback} aria-invalid={problems.length>0}
      aria-describedby={id+'-preview'} oninput={e=>change(e.currentTarget.value)}></textarea>
  {/if}
  <div id={id+'-preview'} aria-live="polite">
    {#if problems.length}
      {#each problems as problem}<p class="error">{problem}</p>{/each}
    {:else}
      <p class="sentence">{preview}</p>
      {#if !value && fallback}<small>{fallback}</small>{/if}
    {/if}
  </div>
</section>
<style>
  section{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);min-width:0}
  label,.field-label{font-weight:600}.row,.tokens{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .row{gap:12px}.tokens{margin:6px 0}
  .tokens button{font-size:12px;padding:3px 6px}
  textarea{display:block;width:100%;min-width:0;resize:vertical;font:inherit}
  .template{margin:4px 0;color:var(--ink);font-family:ui-monospace,monospace;font-size:12px;overflow-wrap:anywhere}
  p{margin:4px 0}.sentence{color:var(--success)}.error{color:var(--danger)}small{color:var(--sub)}
</style>
