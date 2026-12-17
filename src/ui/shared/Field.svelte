<script lang="ts">
  let {label,value=$bindable(''),error,hint,disabled,required,input=$bindable()}:{
    label:string,value?:string,error?:string,hint?:string,disabled?:boolean,required?:boolean,input?:HTMLInputElement
  } = $props()
  const id = $props.id()
</script>

<label for={id}>{label}</label>
<input {id} bind:this={input} bind:value {disabled} {required} aria-invalid={!!error}
  aria-describedby={error || hint ? id+'-note' : undefined} />
{#if error || hint}
  <small id={id+'-note'} class:invalid={error} role={error?'alert':undefined}>{error || hint}</small>
{/if}

<style>
  label,small { display:block; margin:.35rem 0 }
  label { font-weight:600 }
  input { width:100% }
  small { color:var(--sub) }
  .invalid { color:var(--danger) }
  input[aria-invalid=true] { border-color:var(--danger) }
</style>
