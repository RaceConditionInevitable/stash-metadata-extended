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
  <h2 {id}>{title}</h2>
  {@render children?.()}
  <footer>
    <button type="button" onclick={()=>finish(false)}>Cancel</button>
    <button type="button" class:success={tone==='success'} class:danger={tone==='danger'}
      data-primary={tone===undefined?true:undefined} disabled={blocked} onclick={()=>finish(true)}>{action}</button>
  </footer>
</dialog>

<style>
  dialog { width:min(28rem,80vw); box-sizing:border-box; background:var(--panel); color:var(--ink);
    border:1px solid var(--line); border-radius:var(--radius); padding:16px; overflow-wrap:anywhere }
  dialog::backdrop { background:var(--scrim) }
  h2 { margin:0 0 1rem; font-size:18px }
  footer { margin-top:16px; display:flex; gap:8px; flex-wrap:wrap; justify-content:end }
  button.success{color:var(--success);border-color:var(--success);background:color-mix(in srgb,var(--success) 14%,var(--panel))}
  button.danger{color:var(--danger);border-color:var(--danger);background:color-mix(in srgb,var(--danger) 14%,var(--panel))}
</style>
