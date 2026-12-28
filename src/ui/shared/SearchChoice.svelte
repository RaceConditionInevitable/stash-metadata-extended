<script lang="ts" module>
  type SearchChoiceOption = {
    id: string
    name: string
    disabled?: boolean
    meta?: string
  }
</script>

<script lang="ts" generics="Choice extends SearchChoiceOption">
  import type { Snippet } from 'svelte'
  import { Combobox } from 'bits-ui'

  type Page = { rows: readonly Choice[]; count: number }
  type Remote = { status: 'loading' | 'error'; count: number } | ({ status: 'ready' } & Page)
  type Props = {
    label: string
    options?: readonly Choice[]
    choose: (choice: Choice) => void
    load?: (query: string, page: number, signal: AbortSignal) => Promise<Page>
    disabled?: boolean
    // Omit for add-only; null is an empty field. An option with id '' is a value.
    selection?: { id: string; name: string } | null
    onClear?: () => void
    option?: Snippet<[Choice]>
  }

  let { label, options = [], choose, load, disabled = false, selection, onClear, option }: Props = $props()
  const inputId = $props.id()
  const encode = (id: string) => `smx-choice:${id}`
  const pageSize = 12

  let open = $state(false)
  let query = $state('')
  let request = $state({ page: 1, count: 0 })
  let remote = $state.raw<Remote>({ status: 'loading', count: 0 })
  let input = $state<HTMLInputElement | null>(null)
  let boundary = $state<HTMLDivElement>()
  let previous = $state<HTMLButtonElement>()
  let next = $state<HTMLButtonElement>()
  let suppressFocusOpen = false

  const rows = $derived(load
    ? remote.status === 'ready' ? remote.rows : []
    : options.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase())))
  const pages = $derived(Math.max(request.page, Math.ceil(remote.count / pageSize)))
  const showPager = $derived(pages > 1 || request.count > pageSize)
  const clearable = $derived(!disabled && !!onClear && !!selection?.id)
  const hasFooter = $derived(!!load && (remote.status === 'error' || pages > 1))

  $effect(() => {
    if (!open || disabled || !load) return
    const read = load
    const search = query
    const { page, count } = request
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const result = await read(search, page, controller.signal)
        if (!controller.signal.aborted) remote = { status: 'ready', ...result }
      } catch {
        if (!controller.signal.aborted) remote = { status: 'error', count }
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  })

  $effect(() => {
    if (disabled && open) setOpen(false)
  })

  function setOpen(value: boolean) {
    if (open === value || (value && disabled)) return
    open = value
    query = ''
    startPage(1, 0)
  }

  function startPage(page: number, count: number) {
    remote = { status: 'loading', count }
    request = { page, count }
  }

  function search(value: string) {
    setOpen(true)
    if (value === query) return
    query = value
    startPage(1, 0)
  }

  function select(value: string) {
    const item = rows.find(row => encode(row.id) === value)
    if (item && !item.disabled) choose(item)
  }

  function clear() {
    // Focus before removing the clear button; avoid opening a fresh search.
    suppressFocusOpen = true
    input?.focus()
    suppressFocusOpen = false
    setOpen(false)
    onClear?.()
  }

  function turnPage(direction: -1 | 1, button: HTMLButtonElement) {
    const target = request.page + direction
    if (target < 1 || target > pages) return
    if (document.activeElement === button) {
      if (direction === 1 && target === pages) previous?.focus()
      if (direction === -1 && target === 1) next?.focus()
    }
    startPage(target, remote.count)
  }

  function retry(button: HTMLButtonElement) {
    if (document.activeElement === button) input?.focus()
    startPage(request.page, remote.count)
  }

  function leave(event: FocusEvent & { currentTarget: HTMLDivElement }) {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }

  function keydown(event: KeyboardEvent) {
    // Bits closes on input Tab. Let native Tab reach the sibling actions first.
    if (event.key === 'Tab' && !event.shiftKey && open && hasFooter && event.target === input) event.stopPropagation()
  }

  function outside(event: PointerEvent) {
    // Bits sees the footer as outside its listbox; it is inside our focus boundary.
    if (event.target instanceof Node && boundary?.contains(event.target)) event.preventDefault()
  }

  function hover(event: PointerEvent) {
    // Bits excludes disabled items on the keyboard but still highlights them on hover.
    if (event.target instanceof Element && event.target.closest('[role=option][aria-disabled=true]')) event.stopPropagation()
  }

  function keepInputFocus(event: MouseEvent) {
    if (document.activeElement === input) event.preventDefault()
  }
</script>

<label for={inputId}>{label}</label>
<div class="search" bind:this={boundary} onkeydowncapture={keydown} onfocusout={leave} onpointermovecapture={hover}>
  <Combobox.Root
    type="single"
    bind:value={() => selection ? encode(selection.id) : '', select}
    bind:open={() => open, setOpen}
    {disabled}
    allowDeselect={false}
  >
    <div class="control" class:clearable>
      <Combobox.Input
        id={inputId}
        bind:ref={input}
        autocomplete="off"
        placeholder={'Search ' + label.toLowerCase() + '…'}
        onfocus={() => { if (!suppressFocusOpen) setOpen(true) }}
        onclick={() => setOpen(true)}
        oninput={event => search(event.currentTarget.value)}
      >
        {#snippet child({ props })}
          <!-- Bits writes a label on activation. Render the caller's display instead. -->
          <input {...props} value={open ? query : selection?.name ?? ''}/>
        {/snippet}
      </Combobox.Input>
      {#if clearable}
        <button type="button" class="clear" aria-label={'Clear ' + label} title={'Clear ' + label} onclick={clear}>×</button>
      {/if}
    </div>
    <Combobox.Content
      side="bottom"
      align="start"
      sideOffset={2}
      collisionPadding={8}
      strategy="fixed"
      preventScroll={false}
      onInteractOutside={outside}
      onEscapeKeydown={() => input?.focus()}
    >
      {#snippet child({ props, wrapperProps })}
        <div {...wrapperProps} class="menu-shell" inert={!open}
          style:min-width="min(var(--bits-floating-anchor-width), calc(100vw - 16px))"
          style:z-index="5">
          <div {...props} class="menu-list" aria-label={'Available ' + label.toLowerCase()}>
            <Combobox.Viewport class="menu-viewport">
              {#each rows as item (item.id)}
                <Combobox.Item value={encode(item.id)} label={item.name} disabled={item.disabled} class="choice-item">
                  <span class="option-body">
                    {#if option}
                      {@render option(item)}
                    {:else}
                      <span class="option-copy">
                        <span>{item.name}</span>
                        {#if item.meta}<small>{item.meta}</small>{/if}
                      </span>
                    {/if}
                    <span class="option-check" aria-hidden="true">✓</span>
                  </span>
                </Combobox.Item>
              {/each}
            </Combobox.Viewport>
          </div>
          {#if load && remote.status === 'error'}
            <div class="menu-message">
              <span role="alert">Cannot load choices.</span>
              <button type="button" onmousedown={keepInputFocus} onclick={event => retry(event.currentTarget)}>Retry</button>
            </div>
          {:else if load && remote.status === 'loading'}
            <div class="menu-message" role="status">Loading…</div>
          {:else if !rows.length}
            <div class="menu-message" role="status">No matches</div>
          {/if}
          {#if load && showPager}
            <div class="menu-message">
              <button type="button" bind:this={previous} aria-disabled={request.page <= 1} tabindex={request.page <= 1 ? -1 : 0}
                aria-label="Previous page" onmousedown={keepInputFocus} onclick={event => turnPage(-1, event.currentTarget)}>Previous</button>
              <span>Page {request.page} of {pages}</span>
              <button type="button" bind:this={next} aria-disabled={request.page >= pages} tabindex={request.page >= pages ? -1 : 0}
                aria-label="Next page" onmousedown={keepInputFocus} onclick={event => turnPage(1, event.currentTarget)}>Next</button>
            </div>
          {/if}
        </div>
      {/snippet}
    </Combobox.Content>
  </Combobox.Root>
</div>

<style>
  label { display: block; font-size: 13px; margin: 6px 0 4px; }
  .search, .control { position: relative; min-width: 0; }
  .control input { width: 100%; }
  .clearable input { padding-inline-end: 32px; }
  .clear { position: absolute; inset-inline-end: 2px; top: 50%; transform: translateY(-50%); min-width: 28px; padding: 0 4px; border: 0; background: transparent; color: var(--sub); }
  /* Let collision detection flip a populated menu instead of squeezing it into a sliver. */
  .menu-shell { display: flex; flex-direction: column; max-width: calc(100vw - 16px); max-height: max(min(160px, 40dvh), var(--bits-floating-available-height)); background: var(--panel); border: 1px solid var(--edge); border-radius: var(--radius); overflow: auto; color: var(--ink); }
  .menu-list { max-height: 220px; min-height: 0; overflow: hidden; }
  .menu-list :global(.menu-viewport) { min-height: 0; overflow-y: auto; padding: 4px; }
  .search :global(.choice-item) { color: var(--ink); font-size: 13px; cursor: pointer; }
  .search :global(.choice-item[data-highlighted]) { background: var(--active); color: var(--accent); }
  .search :global(.choice-item[data-selected]) { color: var(--accent); }
  .search :global(.choice-item[data-disabled]) { color: var(--sub); opacity: .55; cursor: not-allowed; }
  .option-body { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px 6px; overflow-wrap: anywhere; }
  .option-copy { display: grid; min-width: 0; flex: 1; }
  .option-copy small { color: var(--sub); }
  .option-check { visibility: hidden; color: var(--accent); }
  .search :global(.choice-item[data-selected] .option-check) { visibility: visible; }
  .menu-message { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 5px 8px; color: var(--sub); font-size: 12px; border-top: 1px solid var(--line); }
  .menu-message button { padding: 1px 6px; font-size: 12px; }
  .menu-message button[aria-disabled=true] { opacity: .62; cursor: not-allowed; }
</style>
