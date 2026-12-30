<script lang="ts">
  import type {Snippet} from 'svelte'
  let {title,children,confirm,action='Confirm',cancel,blocked,tone}:{
    title:string,children?:Snippet,confirm:()=>void,action?:string,cancel?:()=>void,blocked?:boolean,
    tone?:'success'|'danger'
  } = $props()
  const id = $props.id()
  let dialog:HTMLDialogElement
  let opener:HTMLElement | null
  export function show() {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.onkeydown = contain
    dialog.showModal()
  }
  function contain(event:KeyboardEvent) {
    if (event.key !== 'Tab') return
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>(
      'a[href],button,input,textarea,select,[tabindex]'
    )).filter(el=>el.tabIndex>=0 && !el.matches(':disabled') && el.getClientRects().length)
    const first = controls[0], last = controls.at(-1)
    if (document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first)?.focus()
    }
  }
  function finish(ok:boolean) {
    dialog.close()
    opener?.focus()
    if (ok) confirm()
    else cancel?.()
  }
</script>

<dialog bind:this={dialog} aria-labelledby={id} oncancel={event=>{event.preventDefault();finish(false)}}>
  <header><h2 {id} class="smx-section-title">{title}</h2></header>
  {@render children?.()}
  <footer>
    <button type="button" class="smx-button--secondary" onclick={()=>finish(false)}>Cancel</button>
    <button type="button"
      class={tone==='success'?'smx-button--success':tone==='danger'?'smx-button--danger':''}
      data-primary={tone===undefined?true:undefined} disabled={blocked} onclick={()=>finish(true)}>{action}</button>
  </footer>
</dialog>

<style>
  dialog { width:min(28rem,80vw); box-sizing:border-box; background:var(--panel); color:var(--ink);
    border:var(--border-width) solid var(--line); border-radius:var(--radius); padding:var(--space-4); overflow-wrap:anywhere }
  dialog::backdrop { background:var(--scrim) }
  header { margin-bottom:var(--space-4) }
  footer { margin-top:var(--space-4); display:flex; gap:var(--space-2); flex-wrap:wrap; justify-content:end }
</style>
