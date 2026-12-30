<script lang="ts">
  let {label,value=$bindable(''),error,hint,disabled,required,input=$bindable()}:{
    label:string,value?:string,error?:string,hint?:string,disabled?:boolean,required?:boolean,input?:HTMLInputElement
  } = $props()
  const id = $props.id()
</script>

<div class="smx-field field">
  <label for={id} class="smx-label">{label}</label>
  <input {id} bind:this={input} bind:value {disabled} {required} aria-invalid={!!error}
    aria-describedby={error || hint ? id+'-note' : undefined} />
  {#if error || hint}
    <small id={id+'-note'} class={error ? 'smx-field-error' : 'smx-hint'} role={error?'alert':undefined}>{error || hint}</small>
  {/if}
</div>

<style>
  .field { width:100% }
  input { width:100% }
</style>
